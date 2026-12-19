import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookOpen, ChevronRight, Search, X } from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { useAuth } from '@/auth/AuthContext';
import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import {
  Card,
  EmptyState,
  ErrorState,
  Header,
  LoadingIndicator,
  StatusBadge,
  TextInput,
} from '@/components/ui';
import { MemberListItem, memberService } from '@/services/memberService';
import { MemberLevelSummary, trainingService } from '@/services/trainingService';

interface Row {
  member: MemberListItem;
  summary: MemberLevelSummary | undefined;
}

export default function TrainingScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const canRecord = can('training.record');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      const members = (await memberService.listMembers()).filter((m) => m.status === 'active');
      const summaries = await trainingService.getSummaries(members.map((m) => m.id));
      setRows(members.map((member) => ({ member, summary: summaries.get(member.id) })));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load training records.');
    }
  }, []);

  // Reload whenever the tab comes into view, so changes made on a member's page show here.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!rows || !q) return rows ?? [];
    return rows.filter(
      (r) => r.member.fullName.toLowerCase().includes(q) || r.member.memberCode.toLowerCase().includes(q),
    );
  }, [rows, query]);

  const counts = useMemo(() => {
    const all = rows ?? [];
    return {
      pending: all.reduce((n, r) => n + (r.summary?.pending ?? 0), 0),
      rework: all.reduce((n, r) => n + (r.summary?.rework ?? 0), 0),
    };
  }, [rows]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header title="Training" subtitle="Syllabus progress and badge assessments" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <View style={styles.introCard}>
          <BookOpen size={20} color={Palette.navy800} />
          <Text style={styles.introText}>
            {canRecord
              ? 'Choose a member to record progress or a badge assessment. Submitted items go to the district for verification.'
              : 'Training progress recorded by the unit leader.'}
          </Text>
        </View>

        {rows === null && !error ? <LoadingIndicator message="Loading members…" /> : null}
        {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}

        {rows && !error ? (
          <>
            {counts.pending + counts.rework > 0 ? (
              <View style={styles.countRow}>
                {counts.pending > 0 ? (
                  <StatusBadge label={`${counts.pending} waiting for verification`} variant="info" size="sm" />
                ) : null}
                {counts.rework > 0 ? (
                  <StatusBadge label={`${counts.rework} sent back for rework`} variant="warning" size="sm" />
                ) : null}
              </View>
            ) : null}

            {rows.length > 6 ? (
              <TextInput
                placeholder="Search by name or member ID"
                value={query}
                onChangeText={setQuery}
                leadingIcon={<Search size={18} color={Palette.slate500} />}
                trailingIcon={
                  query ? (
                    <Pressable onPress={() => setQuery('')} accessibilityLabel="Clear search" hitSlop={12}>
                      <X size={18} color={Palette.slate500} />
                    </Pressable>
                  ) : undefined
                }
                autoCorrect={false}
                containerStyle={styles.search}
              />
            ) : null}

            {filtered.length === 0 ? (
              <EmptyState
                title={rows.length === 0 ? 'No active members' : 'No matches'}
                description={
                  rows.length === 0
                    ? 'Members registered in your unit appear here.'
                    : 'Try a different name or member ID.'
                }
              />
            ) : (
              <Card style={styles.listCard}>
                {filtered.map(({ member, summary }, index) => (
                  <Pressable
                    key={member.id}
                    onPress={() => router.push({ pathname: '/member-training', params: { memberId: member.id } })}
                    style={({ pressed }) => [
                      styles.row,
                      index > 0 && styles.rowDivider,
                      pressed && styles.rowPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${member.fullName}, ${summaryText(summary)}`}>
                    <View style={styles.rowText}>
                      <Text style={styles.name}>{member.fullName}</Text>
                      <Text style={styles.meta}>
                        {member.memberCode} · {member.unitName}
                      </Text>
                      <Text style={styles.level}>{summaryText(summary)}</Text>
                    </View>
                    <View style={styles.rowRight}>
                      {summary?.rework ? <StatusBadge label="Rework" variant="warning" size="sm" /> : null}
                      <ChevronRight size={18} color={Palette.slate400} />
                    </View>
                  </Pressable>
                ))}
              </Card>
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function summaryText(summary: MemberLevelSummary | undefined): string {
  if (!summary || !summary.levelName) return 'All levels complete';
  if (summary.total === 0) return `${summary.levelName}: requirements not set up yet`;
  return `${summary.levelName}: ${summary.done} of ${summary.total} complete`;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.white },
  container: { flex: 1, backgroundColor: Palette.slate50 },
  scrollContent: { padding: Spacing.lg, paddingBottom: Spacing.huge, gap: Spacing.md },
  introCard: {
    flexDirection: 'row',
    gap: Spacing.md,
    backgroundColor: Palette.navy50,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.navy100,
    padding: Spacing.md,
    alignItems: 'flex-start',
  },
  introText: {
    flex: 1,
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate700,
    lineHeight: 19,
  },
  countRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  search: { marginBottom: 0 },
  listCard: { padding: 0, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    minHeight: TouchTarget.minHeight,
    gap: Spacing.sm,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: Palette.slate100 },
  rowPressed: { backgroundColor: Palette.slate50 },
  rowText: { flex: 1, gap: 2 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  name: { fontSize: Typography.fontSizes.base, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  meta: { fontSize: Typography.fontSizes.xs, color: Palette.slate500 },
  level: { fontSize: Typography.fontSizes.sm, color: Palette.navy800, marginTop: 2 },
});
