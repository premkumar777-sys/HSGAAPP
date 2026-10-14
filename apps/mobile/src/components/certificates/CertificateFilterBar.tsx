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
import { CertificateCategory } from '@/services/types';

export type CategoryFilterOption = 'all' | CertificateCategory;

interface CertificateFilterBarProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  categoryFilter: CategoryFilterOption;
  onCategoryFilterChange: (cat: CategoryFilterOption) => void;
  totalFiltered: number;
  onResetFilters?: () => void;
}

const CATEGORY_TABS: { label: string; value: CategoryFilterOption }[] = [
  { label: 'All Certificates', value: 'all' },
  { label: 'Advancement', value: 'advancement' },
  { label: 'Proficiency Badges', value: 'badge' },
  { label: 'Camps & Rallies', value: 'camp' },
  { label: 'Leader Warrants', value: 'warrant' },
];

export const CertificateFilterBar: React.FC<CertificateFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  totalFiltered,
  onResetFilters,
}) => {
  const isFilterActive = searchQuery.trim().length > 0 || categoryFilter !== 'all';

  return (
    <View style={styles.container}>
      {/* Search Input */}
      <TextInput
        placeholder="Search certificate title, ref number, recipient..."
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

      {/* Category Chips Scroll */}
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
                accessibilityLabel={`Filter by ${tab.label}`}
                style={[styles.chip, isSelected && styles.chipActive]}
              >
                <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Results Bar */}
      <View style={styles.statusBar}>
        <Text style={styles.resultCountText}>
          Showing {totalFiltered} certificate{totalFiltered === 1 ? '' : 's'}
        </Text>

        {isFilterActive && onResetFilters ? (
          <Pressable
            onPress={onResetFilters}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Reset certificate filters"
            style={styles.resetBtn}
          >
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
    marginBottom: Spacing.sm,
  },
  searchBar: {
    marginBottom: Spacing.sm,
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
  statusBar: {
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
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: Spacing.xs,
    minHeight: TouchTarget.minHeight,
  },
  resetIcon: {
    marginRight: 4,
  },
  resetText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.navy800,
    fontWeight: Typography.fontWeights.semibold,
  },
});
