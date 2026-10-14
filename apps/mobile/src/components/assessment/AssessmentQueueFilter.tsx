import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { FilterX, Search, X } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { TextInput } from '@/components/ui';
import { AssessmentQueueMetrics, BadgeAssessmentStatus } from '@/services/types';

export type StatusFilterOption = 'all' | BadgeAssessmentStatus;

interface AssessmentQueueFilterProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  statusFilter: StatusFilterOption;
  onStatusChange: (status: StatusFilterOption) => void;
  metrics: AssessmentQueueMetrics | null;
  onResetFilters: () => void;
  totalFiltered: number;
}

const STATUS_TABS: { label: string; value: StatusFilterOption }[] = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'In Review', value: 'in_review' },
  { label: 'Needs Evidence', value: 'needs_evidence' },
  { label: 'Approved', value: 'approved' },
  { label: 'Rejected', value: 'rejected' },
];

export const AssessmentQueueFilter: React.FC<AssessmentQueueFilterProps> = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  metrics,
  onResetFilters,
  totalFiltered,
}) => {
  const isFilterActive = searchQuery.trim().length > 0 || statusFilter !== 'all';

  const getCountForTab = (tabValue: StatusFilterOption): number | undefined => {
    if (!metrics) return undefined;
    switch (tabValue) {
      case 'all':
        return metrics.total;
      case 'pending':
        return metrics.pending;
      case 'in_review':
        return metrics.inReview;
      case 'needs_evidence':
        return metrics.needsEvidence;
      case 'approved':
        return metrics.approved;
      case 'rejected':
        return metrics.rejected;
      default:
        return undefined;
    }
  };

  return (
    <View style={styles.container}>
      {/* Search Input */}
      <TextInput
        placeholder="Search candidate, Member ID, or badge..."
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
              accessibilityLabel="Clear search input">
              <X size={16} color={Palette.slate500} />
            </Pressable>
          ) : undefined
        }
        containerStyle={styles.searchBar}
      />

      {/* Status Filter Horizontal Pills */}
      <View style={styles.pillsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillsScroll}>
          {STATUS_TABS.map((tab) => {
            const isSelected = statusFilter === tab.value;
            const count = getCountForTab(tab.value);

            return (
              <Pressable
                key={tab.value}
                onPress={() => onStatusChange(tab.value)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${tab.label}${count !== undefined ? `, ${count} items` : ''}`}
                style={[
                  styles.pill,
                  isSelected && styles.pillActive,
                ]}>
                <Text
                  style={[
                    styles.pillText,
                    isSelected && styles.pillTextActive,
                  ]}>
                  {tab.label}
                </Text>
                {count !== undefined ? (
                  <View
                    style={[
                      styles.countBadge,
                      isSelected && styles.countBadgeActive,
                    ]}>
                    <Text
                      style={[
                        styles.countText,
                        isSelected && styles.countTextActive,
                      ]}>
                      {count}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Summary status and reset action */}
      <View style={styles.statusBar}>
        <Text style={styles.resultCountText}>
          Showing {totalFiltered} assessment{totalFiltered === 1 ? '' : 's'}
        </Text>

        {isFilterActive && (
          <Pressable
            onPress={onResetFilters}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Reset assessment filters"
            style={styles.resetBtn}>
            <FilterX size={14} color={Palette.navy800} style={styles.resetIcon} />
            <Text style={styles.resetText}>Reset Filters</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
  },
  searchBar: {
    marginBottom: Spacing.sm,
  },
  pillsRow: {
    marginBottom: Spacing.xs,
  },
  pillsScroll: {
    flexDirection: 'row',
    gap: Spacing.xs,
    paddingVertical: 2,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget.minHeight,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.slate100,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  pillActive: {
    backgroundColor: Palette.navy800,
    borderColor: Palette.navy800,
  },
  pillText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  pillTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.semibold,
  },
  countBadge: {
    marginLeft: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.slate200,
  },
  countBadgeActive: {
    backgroundColor: Palette.navy700,
  },
  countText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate700,
  },
  countTextActive: {
    color: Palette.white,
  },
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.xs,
    marginTop: 2,
  },
  resultCountText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: Spacing.xs,
  },
  resetIcon: {
    marginRight: 4,
  },
  resetText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
});
