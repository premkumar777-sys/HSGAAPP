import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  ChevronRight,
  FilterX,
  Search,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, CardBody, EmptyState, Header, LoadingIndicator, StatusBadge, TextInput } from '@/components/ui';
import { StudentSummary } from '@/services/types';
import { studentService } from '@/services/studentService';

type SectionFilter = 'All' | 'Scout' | 'Guide';
type PatrolFilter = 'All' | 'Patrol Cheetah' | 'Patrol Falcon' | 'Patrol Tiger';

const PATROL_OPTIONS: { label: string; value: PatrolFilter }[] = [
  { label: 'All Patrols', value: 'All' },
  { label: 'Cheetah', value: 'Patrol Cheetah' },
  { label: 'Falcon', value: 'Patrol Falcon' },
  { label: 'Tiger', value: 'Patrol Tiger' },
];

export default function StudentsScreen() {
  const router = useRouter();
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('All');
  const [patrolFilter, setPatrolFilter] = useState<PatrolFilter>('All');

  useEffect(() => {
    let isMounted = true;
    studentService.getAssignedStudents().then((data) => {
      if (isMounted) {
        setStudents(data);
        setLoading(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setSectionFilter('All');
    setPatrolFilter('All');
  }, []);

  const isFilterActive =
    searchQuery.trim().length > 0 || sectionFilter !== 'All' || patrolFilter !== 'All';

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSearch =
        !query ||
        s.fullName.toLowerCase().includes(query) ||
        s.memberId.toLowerCase().includes(query);

      const matchesSection =
        sectionFilter === 'All' ? true : s.section === sectionFilter;

      const matchesPatrol =
        patrolFilter === 'All' ? true : s.patrolName === patrolFilter;

      return matchesSearch && matchesSection && matchesPatrol;
    });
  }, [students, searchQuery, sectionFilter, patrolFilter]);

  const handleSelectStudent = (studentId: string) => {
    router.push({
      pathname: '/student-detail',
      params: { studentId },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="My Students"
        subtitle="14th East Hyderabad Scout Troop"
        rightAction={
          <Pressable
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Add new member"
            onPress={() =>
              Alert.alert(
                'Member Enrolment Notice',
                'New scout and guide registrations are officially processed through the HSGA State Portal and countersigned by the School Principal. Direct mobile enrolment will sync in Phase 2.',
                [{ text: 'Understood', style: 'default' }]
              )
            }
            style={styles.addBtn}>
            <UserPlus size={18} color={Palette.navy800} />
          </Pressable>
        }
      />

      {/* Filter and Search Controls */}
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

        {/* Section Tabs: All / Scout / Guide */}
        <View style={styles.sectionRow}>
          <Text style={styles.filterCategoryLabel}>Section:</Text>
          <View style={styles.filterPills}>
            {(['All', 'Scout', 'Guide'] as const).map((tab) => (
              <Pressable
                key={tab}
                onPress={() => setSectionFilter(tab)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${tab === 'All' ? 'all sections' : tab}`}
                style={[
                  styles.pill,
                  sectionFilter === tab && styles.pillActive,
                ]}>
                <Text
                  style={[
                    styles.pillText,
                    sectionFilter === tab && styles.pillTextActive,
                  ]}>
                  {tab === 'All' ? 'All' : `${tab}s`}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Patrol Filter Chips */}
        <View style={styles.patrolRow}>
          <Text style={styles.filterCategoryLabel}>Patrol:</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.patrolPillContainer}>
            {PATROL_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                onPress={() => setPatrolFilter(opt.value)}
                accessible={true}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${opt.label}`}
                style={[
                  styles.patrolChip,
                  patrolFilter === opt.value && styles.patrolChipActive,
                ]}>
                <Text
                  style={[
                    styles.patrolChipText,
                    patrolFilter === opt.value && styles.patrolChipTextActive,
                  ]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Result Counter & Clear Filter Action */}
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

      {/* Roster List or States */}
      <ScrollView
        style={styles.listContainer}
        contentContainerStyle={styles.scrollContent}>
        {loading ? (
          <View style={styles.centerContainer}>
            <LoadingIndicator message="Loading assigned scout troop roster..." />
          </View>
        ) : filteredStudents.length === 0 ? (
          <Card style={styles.emptyCard}>
            <EmptyState
              title="No Members Found"
              description={
                isFilterActive
                  ? 'No Scouts or Guides match your search and active filters. Try modifying or clearing your filters.'
                  : 'No active student records available in this troop.'
              }
              icon={<Users size={36} color={Palette.slate400} />}
              actionLabel={isFilterActive ? 'Clear All Filters' : undefined}
              onAction={isFilterActive ? handleClearFilters : undefined}
            />
          </Card>
        ) : (
          <Card style={styles.card}>
            <CardBody style={styles.cardBody}>
              {filteredStudents.map((student, idx) => (
                <Pressable
                  key={student.id}
                  onPress={() => handleSelectStudent(student.id)}
                  accessible={true}
                  accessibilityRole="button"
                  accessibilityLabel={`${student.fullName}, ${student.rankDisplay}, ${student.memberId}, Patrol: ${student.patrolName}`}
                  style={({ pressed }) => [
                    styles.studentRow,
                    idx !== filteredStudents.length - 1 && styles.rowBorder,
                    pressed && styles.rowPressed,
                  ]}>
                  {/* Avatar badge with section tint */}
                  <View
                    style={[
                      styles.avatar,
                      student.section === 'Guide' ? styles.avatarGuide : styles.avatarScout,
                    ]}>
                    <Text
                      style={[
                        styles.avatarText,
                        student.section === 'Guide'
                          ? styles.avatarTextGuide
                          : styles.avatarTextScout,
                      ]}>
                      {student.fullName
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')}
                    </Text>
                  </View>

                  <View style={styles.studentInfo}>
                    <View style={styles.nameRow}>
                      <Text style={styles.studentName} numberOfLines={1}>
                        {student.fullName}
                      </Text>
                      <StatusBadge
                        label={student.rankDisplay}
                        variant={student.rank === 'tritiya_sopan' ? 'warning' : 'info'}
                        size="sm"
                      />
                    </View>

                    <Text style={styles.studentMeta}>
                      {student.memberId} • {student.patrolName}
                    </Text>

                    <View style={styles.attendanceRow}>
                      <View
                        style={[
                          styles.attendanceIndicator,
                          student.attendanceRate >= 95
                            ? styles.attExcellent
                            : student.attendanceRate >= 90
                            ? styles.attGood
                            : styles.attWarning,
                        ]}
                      />
                      <Text style={styles.attendanceRate}>
                        Attendance: {student.attendanceRate}% • Last Seen: {student.lastSeenDate}
                      </Text>
                    </View>
                  </View>

                  <ChevronRight size={18} color={Palette.slate400} style={styles.chevron} />
                </Pressable>
              ))}
            </CardBody>
          </Card>
        )}

        <View style={styles.mockDisclaimer}>
          <Shield size={14} color={Palette.slate400} style={styles.mockIcon} />
          <Text style={styles.mockText}>
            Sample Scout register isolated from production. Member data mutations will connect to Supabase RLS in Phase 2.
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
  patrolRow: {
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
  patrolPillContainer: {
    flexDirection: 'row',
    gap: Spacing.xs,
    paddingVertical: 2,
  },
  patrolChip: {
    minHeight: TouchTarget.minHeight,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.slate100,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  patrolChipActive: {
    backgroundColor: Palette.green700,
    borderColor: Palette.green700,
  },
  patrolChipText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  patrolChipTextActive: {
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
  loadingText: {
    marginTop: Spacing.md,
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate600,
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
  attendanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  attendanceIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  attExcellent: {
    backgroundColor: Palette.green700,
  },
  attGood: {
    backgroundColor: Palette.infoText,
  },
  attWarning: {
    backgroundColor: Palette.warningText,
  },
  attendanceRate: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    fontWeight: Typography.fontWeights.medium,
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
