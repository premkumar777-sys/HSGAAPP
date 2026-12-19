import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Award, ChevronDown, ChevronRight, Plus } from 'lucide-react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/auth/AuthContext';
import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, EmptyState, ErrorState, LoadingIndicator, StatusBadge, StatusVariant, TextInput } from '@/components/ui';
import { BadgeAssessmentSheet, RecordProgressSheet } from '@/components/training/TrainingForms';
import { CERTIFICATE_STATUS, CertificateItem, certificateService } from '@/services/certificateService';
import { MemberRecord, memberService } from '@/services/memberService';
import {
  formatDay,
  isComplete,
  isEditable,
  MemberBadgeStatus,
  MemberTraining,
  RequirementProgress,
  trainingService,
  TrainingRequirement,
} from '@/services/trainingService';

type Tab = 'syllabus' | 'badges';

function progressBadge(requirement: TrainingRequirement, progress: RequirementProgress | undefined): { label: string; variant: StatusVariant } {
  if (isComplete(requirement, progress)) return { label: progress?.status === 'approved' ? 'Approved' : 'Verified', variant: 'success' };
  switch (progress?.status) {
    case 'verified':
      return { label: 'Awaiting approval', variant: 'info' };
    case 'submitted':
      return { label: 'Submitted', variant: 'info' };
    case 'rework':
      return { label: 'Rework', variant: 'warning' };
    case 'in_training':
      return { label: 'In training', variant: 'neutral' };
    default:
      return { label: 'Not started', variant: 'neutral' };
  }
}

const BADGE_STATUS: Record<MemberBadgeStatus, { label: string; variant: StatusVariant }> = {
  issued: { label: 'Issued', variant: 'success' },
  verified: { label: 'Awaiting approval', variant: 'info' },
  submitted: { label: 'Submitted', variant: 'info' },
  rework: { label: 'Rework', variant: 'warning' },
  not_passed: { label: 'Not passed', variant: 'neutral' },
};

export default function MemberTrainingScreen() {
  const params = useLocalSearchParams<{ memberId?: string }>();
  const memberId = typeof params.memberId === 'string' ? params.memberId : '';
  const { can } = useAuth();
  const canRecord = can('training.record');
  const canRecommend = can('certificates.recommend');

  const [member, setMember] = useState<MemberRecord | null>(null);
  const [training, setTraining] = useState<MemberTraining | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<Tab>('syllabus');
  const [openLevel, setOpenLevel] = useState<string | null>(null);
  const [recording, setRecording] = useState<TrainingRequirement | null>(null);
  const [assessingBadge, setAssessingBadge] = useState(false);
  const [notice, setNotice] = useState('');
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [recommending, setRecommending] = useState<string | null>(null);
  const [recommendNote, setRecommendNote] = useState('');
  const [recommendError, setRecommendError] = useState('');
  const [recommendBusy, setRecommendBusy] = useState(false);

  const load = useCallback(async () => {
    if (!memberId) return;
    try {
      const [m, t, c] = await Promise.all([
        memberService.getMember(memberId),
        trainingService.getMemberTraining(memberId),
        certificateService.list(memberId),
      ]);
      setMember(m);
      setTraining(t);
      setCertificates(c);
      setError(m ? null : 'Member not found.');
      // Open the level the member is working on, the first time.
      setOpenLevel(
        (current) =>
          current ??
          t.levels.find((l) => l.requirements.some((r) => r.mandatory && !isComplete(r, t.progress.get(r.id))))?.id ??
          t.levels[0]?.id ??
          null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load training records.');
    }
  }, [memberId]);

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

  if (!memberId) return <ErrorState message="No member selected." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!member || !training) return <LoadingIndicator message="Loading training records…" />;

  const editable = canRecord && member.status === 'active';
  const liveCertificate = new Map(certificates.filter((c) => c.status !== 'revoked').map((c) => [c.levelId, c]));

  const recommend = async (levelId: string, levelName: string) => {
    setRecommendError('');
    setRecommendBusy(true);
    try {
      await certificateService.recommend(memberId, levelId, recommendNote.trim());
      setRecommending(null);
      setRecommendNote('');
      setNotice(`Recommended for the ${levelName} certificate. It goes to the district to verify.`);
      await load();
    } catch (err) {
      setRecommendError(err instanceof Error ? err.message : 'Could not save the recommendation.');
    } finally {
      setRecommendBusy(false);
    }
  };
  const lockedBadgeIds = new Set(
    training.badges.filter((b) => b.status === 'verified' || b.status === 'issued').map((b) => b.badgeId),
  );

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <View style={styles.memberHeader}>
          <Text style={styles.memberName}>{member.fullName}</Text>
          <Text style={styles.memberMeta}>
            {member.memberCode} · {member.unitName}
          </Text>
        </View>

        {notice ? (
          <View style={styles.notice} accessibilityRole="alert">
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        <View style={styles.tabs} accessibilityRole="tablist">
          {(['syllabus', 'badges'] as Tab[]).map((t) => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t }}
              style={[styles.tab, tab === t && styles.tabActive]}>
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === 'syllabus' ? 'Syllabus' : 'Badges'}
              </Text>
            </Pressable>
          ))}
        </View>

        {tab === 'syllabus'
          ? training.levels.map((level) => {
              const mandatory = level.requirements.filter((r) => r.mandatory);
              const done = mandatory.filter((r) => isComplete(r, training.progress.get(r.id))).length;
              const complete = mandatory.length > 0 && done === mandatory.length;
              const open = openLevel === level.id;
              return (
                <Card key={level.id} style={styles.levelCard}>
                  <Pressable
                    onPress={() => setOpenLevel(open ? null : level.id)}
                    style={styles.levelHeader}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}>
                    <View style={styles.flex}>
                      <Text style={styles.levelName}>{level.name}</Text>
                      <Text style={styles.levelMeta}>
                        {mandatory.length === 0
                          ? 'Requirements not set up yet'
                          : `${done} of ${mandatory.length} mandatory complete`}
                        {level.durationMonths ? ` · ${level.durationMonths} months` : ''}
                      </Text>
                    </View>
                    {complete ? <StatusBadge label="Complete" variant="success" size="sm" /> : null}
                    {open ? (
                      <ChevronDown size={18} color={Palette.slate500} />
                    ) : (
                      <ChevronRight size={18} color={Palette.slate500} />
                    )}
                  </Pressable>
                  {complete ? (
                    <CertificateRow
                      certificate={liveCertificate.get(level.id)}
                      canRecommend={canRecommend && member.status === 'active'}
                      composing={recommending === level.id}
                      note={recommendNote}
                      error={recommending === level.id ? recommendError : ''}
                      busy={recommendBusy}
                      onStart={() => {
                        setNotice('');
                        setRecommendError('');
                        setRecommendNote('');
                        setRecommending(level.id);
                      }}
                      onNote={setRecommendNote}
                      onCancel={() => setRecommending(null)}
                      onSubmit={() => void recommend(level.id, level.name)}
                      onOpen={() => router.push({ pathname: '/certificates', params: { memberId } })}
                    />
                  ) : null}
                  {open
                    ? level.requirements.map((r) => {
                        const p = training.progress.get(r.id);
                        const badge = progressBadge(r, p);
                        const canEdit = editable && isEditable(p);
                        return (
                          <Pressable
                            key={r.id}
                            disabled={!canEdit}
                            onPress={() => {
                              setNotice('');
                              setRecording(r);
                            }}
                            style={({ pressed }) => [styles.reqRow, pressed && styles.pressed]}
                            accessibilityRole={canEdit ? 'button' : undefined}
                            accessibilityLabel={`${r.title}, ${badge.label}`}
                            accessibilityHint={canEdit ? 'Record progress' : undefined}>
                            <View style={styles.flex}>
                              <Text style={styles.reqTitle}>
                                {r.title}
                                {!r.mandatory ? <Text style={styles.optional}> (optional)</Text> : null}
                              </Text>
                              {p?.completedOn ? (
                                <Text style={styles.reqMeta}>
                                  Completed {formatDay(p.completedOn)}
                                  {p.verifiedByName ? ` · verified by ${p.verifiedByName}` : ''}
                                </Text>
                              ) : null}
                              {p?.status === 'rework' && p.decisionNote ? (
                                <Text style={styles.reworkNote}>Rework: {p.decisionNote}</Text>
                              ) : null}
                            </View>
                            <StatusBadge label={badge.label} variant={badge.variant} size="sm" />
                          </Pressable>
                        );
                      })
                    : null}
                </Card>
              );
            })
          : null}

        {tab === 'badges' ? (
          <>
            {editable ? (
              <Button
                label="Record badge assessment"
                leftIcon={<Plus size={18} color={Palette.white} />}
                onPress={() => {
                  setNotice('');
                  setAssessingBadge(true);
                }}
              />
            ) : null}
            {training.badges.length === 0 ? (
              <EmptyState
                icon={<Award size={28} color={Palette.slate400} />}
                title="No badge assessments yet"
                description="Proficiency badge results recorded for this member appear here."
              />
            ) : (
              <Card style={styles.levelCard}>
                {training.badges.map((b, i) => (
                  <View key={b.id} style={[styles.reqRow, i === 0 && styles.firstRow]}>
                    <View style={styles.flex}>
                      <Text style={styles.reqTitle}>{b.badgeName}</Text>
                      <Text style={styles.reqMeta}>
                        Assessed {formatDay(b.assessedOn)} · {b.examinerName}
                      </Text>
                      {b.badgeNumber ? (
                        <Text style={styles.reqMeta}>
                          {b.badgeNumber} · issued {formatDay(b.issuedOn)}
                        </Text>
                      ) : null}
                      {b.status === 'rework' && b.decisionNote ? (
                        <Text style={styles.reworkNote}>Rework: {b.decisionNote}</Text>
                      ) : null}
                    </View>
                    <StatusBadge label={BADGE_STATUS[b.status].label} variant={BADGE_STATUS[b.status].variant} size="sm" />
                  </View>
                ))}
              </Card>
            )}
          </>
        ) : null}
      </ScrollView>

      {recording ? (
        <RecordProgressSheet
          visible
          memberName={member.fullName}
          requirement={recording}
          progress={training.progress.get(recording.id)}
          onClose={() => setRecording(null)}
          onSave={async (input) => {
            await trainingService.recordProgress(member.id, recording.id, input);
            setRecording(null);
            setNotice(
              input.status === 'submitted'
                ? `Submitted “${recording.title}” for verification.`
                : `Saved “${recording.title}” as in training.`,
            );
            await load();
          }}
        />
      ) : null}
      {assessingBadge ? (
        <BadgeAssessmentSheet
          visible
          memberName={member.fullName}
          badges={training.badgeList}
          lockedBadgeIds={lockedBadgeIds}
          onClose={() => setAssessingBadge(false)}
          onSave={async (input) => {
            await trainingService.recordBadgeAssessment(member.id, input);
            setAssessingBadge(false);
            const name = training.badgeList.find((b) => b.id === input.badgeId)?.name ?? 'Badge';
            setNotice(
              input.result === 'pass'
                ? `${name}: passed, sent to the district for verification.`
                : `${name}: recorded as not passed.`,
            );
            await load();
          }}
        />
      ) : null}
    </>
  );
}

function CertificateRow({
  certificate,
  canRecommend,
  composing,
  note,
  error,
  busy,
  onStart,
  onNote,
  onCancel,
  onSubmit,
  onOpen,
}: {
  certificate: CertificateItem | undefined;
  canRecommend: boolean;
  composing: boolean;
  note: string;
  error: string;
  busy: boolean;
  onStart: () => void;
  onNote: (value: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
  onOpen: () => void;
}) {
  const mayRecommend = canRecommend && (!certificate || certificate.status === 'rework');
  if (!certificate && !mayRecommend) return null;
  return (
    <View style={styles.certRow}>
      {certificate ? (
        <Pressable
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={`Certificate: ${CERTIFICATE_STATUS[certificate.status].label}`}
          accessibilityHint="Shows this member's certificates"
          style={styles.certStatus}>
          <Award size={16} color={Palette.slate600} />
          <Text style={styles.certLabel}>Certificate</Text>
          <StatusBadge
            label={CERTIFICATE_STATUS[certificate.status].label}
            variant={CERTIFICATE_STATUS[certificate.status].variant}
            size="sm"
          />
        </Pressable>
      ) : null}
      {certificate?.status === 'rework' && certificate.decisionNote ? (
        <Text style={styles.reworkNote}>Sent back: {certificate.decisionNote}</Text>
      ) : null}
      {mayRecommend && !composing ? (
        <Button
          label={certificate ? 'Recommend again' : 'Recommend for certificate'}
          variant="outline"
          size="sm"
          onPress={onStart}
        />
      ) : null}
      {composing ? (
        <View style={styles.recommendForm}>
          <TextInput
            label="Note for the district (optional)"
            value={note}
            onChangeText={onNote}
            maxLength={500}
            errorMessage={error || undefined}
          />
          <View style={styles.recommendActions}>
            <Button label="Recommend" onPress={onSubmit} loading={busy} size="sm" />
            <Button label="Cancel" variant="outline" onPress={onCancel} size="sm" />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  certRow: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
  },
  certStatus: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 36 },
  certLabel: { fontSize: Typography.fontSizes.sm, color: Palette.slate700, fontWeight: Typography.fontWeights.medium },
  recommendForm: { gap: Spacing.sm },
  recommendActions: { flexDirection: 'row', gap: Spacing.sm },
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: Palette.slate50 },
  content: { padding: Spacing.lg, paddingBottom: Spacing.huge, gap: Spacing.md },
  memberHeader: { gap: 2 },
  memberName: { fontSize: Typography.fontSizes.xl, fontWeight: Typography.fontWeights.bold, color: Palette.slate900 },
  memberMeta: { fontSize: Typography.fontSizes.sm, color: Palette.slate500 },
  notice: {
    backgroundColor: Palette.green50,
    borderColor: Palette.green100,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  noticeText: { color: Palette.green800, fontSize: Typography.fontSizes.sm },
  tabs: {
    flexDirection: 'row',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xs,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
  },
  tabActive: { backgroundColor: Palette.white },
  tabText: { fontSize: Typography.fontSizes.sm, color: Palette.slate600, fontWeight: Typography.fontWeights.medium },
  tabTextActive: { color: Palette.navy800, fontWeight: Typography.fontWeights.semibold },
  levelCard: { padding: 0, overflow: 'hidden' },
  levelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.lg,
    minHeight: TouchTarget.minHeight,
  },
  levelName: { fontSize: Typography.fontSizes.md, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  levelMeta: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, marginTop: 2 },
  reqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    minHeight: TouchTarget.minHeight,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  firstRow: { borderTopWidth: 0 },
  pressed: { backgroundColor: Palette.slate50 },
  reqTitle: { fontSize: Typography.fontSizes.base, color: Palette.slate900 },
  optional: { color: Palette.slate500, fontSize: Typography.fontSizes.sm },
  reqMeta: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, marginTop: 2 },
  reworkNote: { fontSize: Typography.fontSizes.xs, color: Palette.amber700, marginTop: 2 },
});
