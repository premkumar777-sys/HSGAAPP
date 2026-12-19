import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, FilterX, Search, Shield, UserPlus, Users, X } from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { useAuth } from '@/auth/AuthContext';
import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import {
  Card,
  CardBody,
  EmptyState,
  ErrorState,
  Header,
  LoadingIndicator,
  StatusBadge,
  TextInput,
} from '@/components/ui';
import { classLabel, MemberListItem, memberService } from '@/services/memberService';

type SectionFilter = 'All' | 'scouts' | 'guides';

const SECTION_TABS: { value: SectionFilter; label: string }[] = [
  { value: 'All', label: 'All' },
  { value: 'scouts', label: 'Scouts' },
  { value: 'guides', label: 'Guides' },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function StudentsScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const [students, setStudents] = useState<MemberListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('All');

  // Reload whenever the tab comes into focus; ignore results from a stale run.
  const load = useCallback(() => {
    let active = true;
    memberService
      .listMembers()
      .then((data) => {
        if (!active) return;
        setStudents(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load members.');
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
        setRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(load);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setSectionFilter('All');
  }, []);

  const isFilterActive = searchQuery.trim().length > 0 || sectionFilter !== 'All';

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSearch =
        !query ||
        s.fullName.toLowerCase().includes(query) ||
        s.memberCode.toLowerCase().includes(query);
      const matchesSection = sectionFilter === 'All' || s.wing === sectionFilter;
      return matchesSearch && matchesSection;
    });
  }, [students, searchQuery, sectionFilter]);

  const handleSelectStudent = (studentId: string) => {
    router.push({ pathname: '/student-detail', params: { studentId } });
  };

  const subtitle = session?.user.unitName || session?.user.schoolName || 'Your members';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="My Students"
        subtitle={subtitle}
        rightAction={
          <Pressable
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="How to register a new member"
            onPress={() =>
              Alert.alert(
                'Register a member',
                'New Scouts and Guides are registered on the HSGA web portal (Members → Register member). They appear here as soon as they are registered.',
                [{ text: 'OK', style: 'default' }],
              )
            }
            style={styles.addBtn}>
            <UserPlus size={18} color={Palette.navy800} />
          </Pressable>
        }
      />

      {/* Search and section filter */}
      <View style={styles.filterSection}>
        <TextInput
          placeholder="Search by name or Member ID..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          leadingIcon={<Search size={18} color={Palette.slate400} />}
          trailingIcon={
            searchQuery.length > 0 ? (
              <Pressable
                onPress={() => setSearchQuery('')}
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

        <View style={styles.sectionRow}>
          <Text style={styles.filterCategoryLabel}>Section:</Text>
          <View style={styles.filterPills}>
            {SECTION_TABS.map((tab) => (
              <Pressable
                key={tab.value}
                onPress={() => setSectionFilter(tab.value)}
                accessible={true}
                accessibilityRole="button"
                accessibilityState={{ selected: sectionFilter === tab.value }}
                accessibilityLabel={`Show ${tab.value === 'All' ? 'all members' : tab.label}`}
                style={[styles.pill, sectionFilter === tab.value && styles.pillActive]}>
                <Text style={[styles.pillText, sectionFilter === tab.value && styles.pillTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.statusBar}>
          <Text style={styles.countText}>
            Showing {filteredStudents.length} of {students.length} members
          </Text>
          {isFilterActive ? (
            <Pressable
              onPress={handleClearFilters}
              accessible={true}
              accessibilityRole="button"
              accessibilityLabel="Clear all filters"
              style={styles.clearFilterBtn}>
              <FilterX size={14} color={Palette.navy800} style={styles.clearIcon} />
              <Text style={styles.clearFilterText}>Reset Filters</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={styles.listContainer}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Palette.navy800]}
            tintColor={Palette.navy800}
          />
        }>
        {loading ? (
          <View style={styles.centerContainer}>
            <LoadingIndicator message="Loading your members..." />
          </View>
        ) : error && students.length === 0 ? (
          <Card style={styles.emptyCard}>
            <ErrorState message={error} onRetry={onRefresh} />
          </Card>
        ) : filteredStudents.length === 0 ? (
          <Card style={styles.emptyCard}>
            <EmptyState
              title="No Members Found"
              description={
                isFilterActive
                  ? 'No Scouts or Guides match your search. Try changing or clearing the filters.'
                  : 'No members are registered in your unit yet. They are registered on the HSGA web portal.'
              }
              icon={<Users size={36} color={Palette.slate400} />}
              actionLabel={isFilterActive ? 'Clear All Filters' : undefined}
              onAction={isFilterActive ? handleClearFilters : undefined}
            />
          </Card>
        ) : (
          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              {filteredStudents.map((student, idx) => {
                const guide = student.wing === 'guides';
                const classText = classLabel(student);
                return (
                  <Pressable
                    key={student.id}
                    onPress={() => handleSelectStudent(student.id)}
                    accessible={true}
                    accessibilityRole="button"
                    accessibilityLabel={`${student.fullName}, ${student.memberCode}, ${student.unitName}${
                      student.status === 'inactive' ? ', inactive' : ''
                    }`}
                    style={({ pressed }) => [
                      styles.studentRow,
                      idx !== filteredStudents.length - 1 && styles.rowBorder,
                      pressed && styles.rowPressed,
                    ]}>
                    <View style={[styles.avatar, guide ? styles.avatarGuide : styles.avatarScout]}>
                      <Text style={[styles.avatarText, guide ? styles.avatarTextGuide : styles.avatarTextScout]}>
                        {initials(student.fullName)}
                      </Text>
                    </View>

                    <View style={styles.studentInfo}>
                      <View style={styles.nameRow}>
                        <Text style={styles.studentName} numberOfLines={1}>
                          {student.fullName}
                        </Text>
                        {student.status === 'inactive' ? (
                          <StatusBadge label="Inactive" variant="neutral" size="sm" />
                        ) : null}
                      </View>
                      <Text style={styles.studentMeta}>
                        {student.memberCode}
                        {classText ? ` • ${classText}` : ''}
                      </Text>
                      <Text style={styles.studentMeta} numberOfLines={1}>
                        {student.unitName}
                      </Text>
                    </View>

                    <ChevronRight size={18} color={Palette.slate400} style={styles.chevron} />
                  </Pressable>
                );
              })}
            </CardBody>
          </Card>
        )}

        <View style={styles.mockDisclaimer}>
          <Shield size={14} color={Palette.slate400} style={styles.mockIcon} />
          <Text style={styles.mockText}>
            You see only the members of your unit or school. Rank, patrol and attendance will appear here when those
            modules are built.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.white,
  },
  addBtn: {
    minWidth: TouchTarget.minWidth,
    minHeight: TouchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.sm,
  },
  filterSection: {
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
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  filterCategoryLabel: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate500,
    width: 58,
  },
  filterPills: {
    flexDirection: 'row',
    gap: Spacing.sm,
    flex: 1,
  },
  pill: {
    minHeight: TouchTarget.minHeight,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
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
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.xs,
    marginTop: 2,
  },
  countText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  clearFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: Spacing.xs,
  },
  clearIcon: {
    marginRight: 4,
  },
  clearFilterText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  listContainer: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  scrollContent: {
    padding: Spacing.lg,
  },
  centerContainer: {
    paddingVertical: Spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: Palette.white,
  },
  cardBody: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  emptyCard: {
    backgroundColor: Palette.white,
    paddingVertical: Spacing.md,
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    minHeight: 68,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
  },
  rowPressed: {
    backgroundColor: Palette.slate50,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  avatarScout: {
    backgroundColor: Palette.navy50,
    borderWidth: 1,
    borderColor: Palette.navy100,
  },
  avatarGuide: {
    backgroundColor: Palette.amber50,
    borderWidth: 1,
    borderColor: Palette.amber100,
  },
  avatarText: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
  },
  avatarTextScout: {
    color: Palette.navy800,
  },
  avatarTextGuide: {
    color: Palette.amber700,
  },
  studentInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  studentName: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
    flex: 1,
    marginRight: Spacing.xs,
  },
  studentMeta: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginBottom: 2,
  },
  chevron: {
    marginLeft: Spacing.sm,
  },
  mockDisclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.sm,
  },
  mockIcon: {
    marginRight: Spacing.xs,
  },
  mockText: {
    flex: 1,
    fontSize: 11,
    color: Palette.slate500,
    lineHeight: 14,
  },
});
