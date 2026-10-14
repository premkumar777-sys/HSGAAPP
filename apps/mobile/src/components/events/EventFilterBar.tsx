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
import { EventCategory, EventLevel } from '@/services/types';

export type TimeFilterOption = 'upcoming' | 'past' | 'all';
export type LevelFilterOption = 'all' | EventLevel;
export type CategoryFilterOption = 'all' | EventCategory;

interface EventFilterBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  timeFilter: TimeFilterOption;
  onTimeFilterChange: (opt: TimeFilterOption) => void;
  levelFilter: LevelFilterOption;
  onLevelFilterChange: (opt: LevelFilterOption) => void;
  categoryFilter: CategoryFilterOption;
  onCategoryFilterChange: (opt: CategoryFilterOption) => void;
  onResetFilters?: () => void;
  totalFiltered: number;
}

const LEVEL_TABS: { label: string; value: LevelFilterOption }[] = [
  { label: 'All Levels', value: 'all' },
  { label: 'State', value: 'state' },
  { label: 'District', value: 'district' },
  { label: 'Unit', value: 'unit' },
];

const CATEGORY_TABS: { label: string; value: CategoryFilterOption }[] = [
  { label: 'All Types', value: 'all' },
  { label: 'Camps', value: 'camp' },
  { label: 'Rallies', value: 'rally' },
  { label: 'Training', value: 'training' },
  { label: 'Circulars', value: 'circular' },
];

export const EventFilterBar: React.FC<EventFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  timeFilter,
  onTimeFilterChange,
  levelFilter,
  onLevelFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  onResetFilters,
  totalFiltered,
}) => {
  const isFilterActive =
    searchQuery.trim().length > 0 ||
    timeFilter !== 'upcoming' ||
    levelFilter !== 'all' ||
    categoryFilter !== 'all';

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <TextInput
        placeholder="Search camps, rallies, circulars, venues..."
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
              accessibilityLabel="Clear search text">
              <X size={16} color={Palette.slate500} />
            </Pressable>
          ) : undefined
        }
        containerStyle={styles.searchBar}
      />

      {/* Timing Segmented Control (Upcoming vs Past) */}
      <View style={styles.timeSegmentRow}>
        <Pressable
          onPress={() => onTimeFilterChange('upcoming')}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Filter by upcoming events"
          style={[styles.segmentBtn, timeFilter === 'upcoming' && styles.segmentBtnActive]}>
          <Text
            style={[
              styles.segmentText,
              timeFilter === 'upcoming' && styles.segmentTextActive,
            ]}>
            Upcoming Events
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onTimeFilterChange('past')}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Filter by past events"
          style={[styles.segmentBtn, timeFilter === 'past' && styles.segmentBtnActive]}>
          <Text
            style={[
              styles.segmentText,
              timeFilter === 'past' && styles.segmentTextActive,
            ]}>
            Past Events
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onTimeFilterChange('all')}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Filter by all events"
          style={[styles.segmentBtn, timeFilter === 'all' && styles.segmentBtnActive]}>
          <Text
            style={[
              styles.segmentText,
              timeFilter === 'all' && styles.segmentTextActive,
            ]}>
            All
          </Text>
        </Pressable>
      </View>

      {/* Level Filter Chips */}
      <View style={styles.chipsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}>
          {LEVEL_TABS.map((tab) => {
            const isSelected = levelFilter === tab.value;
            return (
              <Pressable
                key={tab.value}
                onPress={() => onLevelFilterChange(tab.value)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Filter level ${tab.label}`}
                style={[styles.chip, isSelected && styles.chipActive]}>
                <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Category Filter Chips */}
      <View style={styles.chipsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}>
          {CATEGORY_TABS.map((tab) => {
            const isSelected = categoryFilter === tab.value;
            return (
              <Pressable
                key={tab.value}
                onPress={() => onCategoryFilterChange(tab.value)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Filter category ${tab.label}`}
                style={[styles.catChip, isSelected && styles.catChipActive]}>
                <Text style={[styles.catChipText, isSelected && styles.catChipTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Status Bar with Reset Action */}
      <View style={styles.statusBar}>
        <Text style={styles.resultCountText}>
          Showing {totalFiltered} event{totalFiltered === 1 ? '' : 's'}
        </Text>

        {isFilterActive && onResetFilters ? (
          <Pressable
            onPress={onResetFilters}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Reset event filters"
            style={styles.resetBtn}>
            <FilterX size={14} color={Palette.navy800} style={styles.resetIcon} />
            <Text style={styles.resetText}>Reset Filters</Text>
          </Pressable>
        ) : null}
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
  timeSegmentRow: {
    flexDirection: 'row',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    padding: 3,
    marginBottom: Spacing.xs,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.sm,
    minHeight: TouchTarget.minHeight - 12,
  },
  segmentBtnActive: {
    backgroundColor: Palette.white,
    shadowColor: Palette.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate600,
  },
  segmentTextActive: {
    color: Palette.navy800,
    fontWeight: Typography.fontWeights.semibold,
  },
  chipsRow: {
    marginVertical: 2,
  },
  chipsScroll: {
    flexDirection: 'row',
    gap: Spacing.xs,
    paddingVertical: 2,
  },
  chip: {
    minHeight: TouchTarget.minHeight,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.slate100,
    borderWidth: 1,
    borderColor: Palette.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: Palette.navy800,
    borderColor: Palette.navy800,
  },
  chipText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  chipTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.semibold,
  },
  catChip: {
    minHeight: TouchTarget.minHeight,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.slate50,
    borderWidth: 1,
    borderColor: Palette.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catChipActive: {
    backgroundColor: Palette.green700,
    borderColor: Palette.green700,
  },
  catChipText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate600,
  },
  catChipTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.semibold,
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
