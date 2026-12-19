import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, X } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, TextInput } from '@/components/ui';
import {
  Badge,
  formatDay,
  ProgressInput,
  REQUIREMENT_CATEGORIES,
  RequirementProgress,
  todayIst,
  TrainingRequirement,
} from '@/services/trainingService';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Checks a YYYY-MM-DD date: required, real, not in the future. Returns an error or null. */
function dateError(value: string): string | null {
  if (!DATE_PATTERN.test(value)) return 'Enter the date as YYYY-MM-DD.';
  const [y, m, d] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (parsed.getUTCMonth() !== m - 1 || parsed.getUTCDate() !== d) return 'That date does not exist.';
  if (value > todayIst()) return 'The date cannot be in the future.';
  if (y < 2000) return 'Check the year.';
  return null;
}

function Sheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <View style={styles.sheetTitleColumn}>
            <Text style={styles.sheetTitle}>{title}</Text>
            {subtitle ? <Text style={styles.sheetSubtitle}>{subtitle}</Text> : null}
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} style={styles.close}>
            <X size={22} color={Palette.slate700} />
          </Pressable>
        </View>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; hint?: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choiceRow} accessibilityRole="radiogroup">
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[styles.choice, selected && styles.choiceSelected]}>
              <Text style={[styles.choiceLabel, selected && styles.choiceLabelSelected]}>{o.label}</Text>
              {o.hint ? <Text style={styles.choiceHint}>{o.hint}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function DateField({ label, value, onChange, error }: { label: string; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <View style={styles.field}>
      <TextInput
        label={label}
        value={value}
        onChangeText={onChange}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        errorMessage={error}
        helperText={!error && DATE_PATTERN.test(value) ? formatDay(value) : undefined}
      />
      <View style={styles.chipRow}>
        {[
          { label: 'Today', value: todayIst() },
          { label: 'Yesterday', value: todayIst(-1) },
        ].map((chip) => (
          <Pressable
            key={chip.label}
            onPress={() => onChange(chip.value)}
            style={[styles.chip, value === chip.value && styles.chipSelected]}
            accessibilityRole="button">
            <Text style={[styles.chipText, value === chip.value && styles.chipTextSelected]}>{chip.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Record progress on one requirement
// ---------------------------------------------------------------------------

export function RecordProgressSheet({
  visible,
  memberName,
  requirement,
  progress,
  onClose,
  onSave,
}: {
  visible: boolean;
  memberName: string;
  requirement: TrainingRequirement;
  progress: RequirementProgress | undefined;
  onClose: () => void;
  onSave: (input: ProgressInput) => Promise<void>;
}) {
  const [status, setStatus] = useState<'in_training' | 'submitted'>(
    progress?.status === 'in_training' || !progress ? 'in_training' : 'submitted',
  );
  const [completedOn, setCompletedOn] = useState(progress?.completedOn ?? todayIst());
  const [assessor, setAssessor] = useState(progress?.assessorName ?? '');
  const [score, setScore] = useState(progress?.score === null || progress?.score === undefined ? '' : String(progress.score));
  const [notes, setNotes] = useState(progress?.notes ?? '');
  const [errors, setErrors] = useState<{ date?: string; score?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const next: typeof errors = {};
    if (status === 'submitted' || completedOn.trim()) {
      const e = status === 'submitted' && !completedOn.trim() ? 'Enter the date it was completed.' : dateError(completedOn.trim());
      if (e) next.date = e;
    }
    const scoreValue = score.trim() === '' ? null : Number(score);
    if (scoreValue !== null && (!Number.isFinite(scoreValue) || scoreValue < 0 || scoreValue > 100)) {
      next.score = 'Enter a score from 0 to 100, or leave it blank.';
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSave({
        status,
        completedOn: completedOn.trim() || null,
        assessorName: assessor.trim(),
        score: scoreValue,
        notes: notes.trim(),
      });
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Could not save. Try again.' });
      setSaving(false);
    }
  };

  return (
    <Sheet visible={visible} title={requirement.title} subtitle={`${memberName} · ${REQUIREMENT_CATEGORIES[requirement.category]}`} onClose={onClose}>
      {requirement.description ? <Text style={styles.instructions}>{requirement.description}</Text> : null}
      {progress?.status === 'rework' && progress.decisionNote ? (
        <View style={styles.reworkBox}>
          <Text style={styles.reworkTitle}>Sent back for rework</Text>
          <Text style={styles.reworkText}>{progress.decisionNote}</Text>
        </View>
      ) : null}

      <Choice
        label="Status"
        value={status}
        onChange={setStatus}
        options={[
          { value: 'in_training', label: 'In training', hint: 'Practising; not ready yet' },
          { value: 'submitted', label: 'Completed', hint: 'Send to the district to verify' },
        ]}
      />
      <DateField
        label={status === 'submitted' ? 'Date completed' : 'Date completed (if done)'}
        value={completedOn}
        onChange={setCompletedOn}
        error={errors.date}
      />
      <TextInput label="Assessor (optional)" value={assessor} onChangeText={setAssessor} maxLength={100} containerStyle={styles.field} />
      <TextInput
        label="Score 0–100 (optional)"
        value={score}
        onChangeText={setScore}
        keyboardType="decimal-pad"
        maxLength={6}
        errorMessage={errors.score}
        containerStyle={styles.field}
      />
      <TextInput
        label="Trainer notes (optional)"
        value={notes}
        onChangeText={setNotes}
        multiline
        maxLength={1000}
        style={styles.multiline}
        containerStyle={styles.field}
      />
      {errors.form ? (
        <Text style={styles.formError} accessibilityRole="alert">
          {errors.form}
        </Text>
      ) : null}
      <Button
        label={status === 'submitted' ? 'Submit for verification' : 'Save progress'}
        onPress={() => void save()}
        loading={saving}
        size="lg"
      />
      <Text style={styles.footnote}>
        Photos and attachments will be added with the documents module. Once the district verifies this, it can no longer be
        changed here.
      </Text>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Record a badge assessment
// ---------------------------------------------------------------------------

export function BadgeAssessmentSheet({
  visible,
  memberName,
  badges,
  lockedBadgeIds,
  onClose,
  onSave,
}: {
  visible: boolean;
  memberName: string;
  badges: Badge[];
  /** Badges already verified or issued for this member. */
  lockedBadgeIds: Set<string>;
  onClose: () => void;
  onSave: (input: { badgeId: string; assessedOn: string; examinerName: string; result: 'pass' | 'fail'; evidenceNote: string }) => Promise<void>;
}) {
  const [badgeId, setBadgeId] = useState<string | null>(null);
  const [assessedOn, setAssessedOn] = useState(todayIst());
  const [examiner, setExaminer] = useState('');
  const [result, setResult] = useState<'pass' | 'fail'>('pass');
  const [evidence, setEvidence] = useState('');
  const [errors, setErrors] = useState<{ badge?: string; date?: string; examiner?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);
  const available = badges.filter((b) => !lockedBadgeIds.has(b.id));

  const save = async () => {
    const next: typeof errors = {};
    if (!badgeId) next.badge = 'Choose a badge.';
    const d = dateError(assessedOn.trim());
    if (d) next.date = d;
    if (examiner.trim().length < 2) next.examiner = 'Enter the examiner’s name.';
    setErrors(next);
    if (Object.keys(next).length || !badgeId) return;
    setSaving(true);
    try {
      await onSave({ badgeId, assessedOn: assessedOn.trim(), examinerName: examiner.trim(), result, evidenceNote: evidence.trim() });
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : 'Could not save. Try again.' });
      setSaving(false);
    }
  };

  return (
    <Sheet visible={visible} title="Badge assessment" subtitle={memberName} onClose={onClose}>
      <View style={styles.field}>
        <Text style={styles.label}>Badge</Text>
        <View style={styles.badgeGrid} accessibilityRole="radiogroup">
          {available.map((b) => {
            const selected = b.id === badgeId;
            return (
              <Pressable
                key={b.id}
                onPress={() => setBadgeId(b.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={[styles.badgeChip, selected && styles.choiceSelected]}>
                {selected ? <Check size={14} color={Palette.navy800} /> : null}
                <Text style={[styles.chipText, selected && styles.choiceLabelSelected]}>{b.name}</Text>
              </Pressable>
            );
          })}
        </View>
        {errors.badge ? <Text style={styles.fieldError}>{errors.badge}</Text> : null}
      </View>
      <DateField label="Assessment date" value={assessedOn} onChange={setAssessedOn} error={errors.date} />
      <TextInput
        label="Examiner"
        value={examiner}
        onChangeText={setExaminer}
        maxLength={100}
        errorMessage={errors.examiner}
        containerStyle={styles.field}
      />
      <Choice
        label="Result"
        value={result}
        onChange={setResult}
        options={[
          { value: 'pass', label: 'Passed', hint: 'Send to the district to verify' },
          { value: 'fail', label: 'Not passed', hint: 'Kept on record; can be re-assessed' },
        ]}
      />
      <TextInput
        label="Evidence (optional)"
        placeholder="What the member showed or made"
        value={evidence}
        onChangeText={setEvidence}
        multiline
        maxLength={1000}
        style={styles.multiline}
        containerStyle={styles.field}
      />
      {errors.form ? (
        <Text style={styles.formError} accessibilityRole="alert">
          {errors.form}
        </Text>
      ) : null}
      <Button label="Save assessment" onPress={() => void save()} loading={saving} size="lg" />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheet: { flex: 1, backgroundColor: Palette.white },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
    gap: Spacing.md,
  },
  sheetTitleColumn: { flex: 1 },
  sheetTitle: { fontSize: Typography.fontSizes.lg, fontWeight: Typography.fontWeights.bold, color: Palette.slate900 },
  sheetSubtitle: { fontSize: Typography.fontSizes.sm, color: Palette.slate500, marginTop: 2 },
  close: { minHeight: TouchTarget.minHeight, minWidth: TouchTarget.minWidth, alignItems: 'center', justifyContent: 'center', marginTop: -Spacing.md },
  sheetBody: { padding: Spacing.lg, paddingBottom: Spacing.huge, gap: Spacing.md },
  instructions: { fontSize: Typography.fontSizes.sm, color: Palette.slate700, lineHeight: 20 },
  reworkBox: {
    backgroundColor: Palette.amber50,
    borderColor: Palette.amber100,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  reworkTitle: { fontWeight: Typography.fontWeights.semibold, color: Palette.amber700, fontSize: Typography.fontSizes.sm },
  reworkText: { color: Palette.slate800, fontSize: Typography.fontSizes.sm, marginTop: 2 },
  field: { marginBottom: 0 },
  label: { fontSize: Typography.fontSizes.sm, fontWeight: Typography.fontWeights.medium, color: Palette.slate700, marginBottom: Spacing.xs },
  choiceRow: { flexDirection: 'row', gap: Spacing.sm },
  choice: {
    flex: 1,
    borderWidth: 1,
    borderColor: Palette.slate300,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    minHeight: TouchTarget.minHeight,
  },
  choiceSelected: { borderColor: Palette.navy800, backgroundColor: Palette.navy50, borderWidth: 2 },
  choiceLabel: { fontSize: Typography.fontSizes.base, fontWeight: Typography.fontWeights.semibold, color: Palette.slate800 },
  choiceLabelSelected: { color: Palette.navy800 },
  choiceHint: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, marginTop: 2 },
  chipRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: Palette.slate300,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
  },
  chipSelected: { borderColor: Palette.navy800, backgroundColor: Palette.navy50 },
  chipText: { fontSize: Typography.fontSizes.sm, color: Palette.slate700 },
  chipTextSelected: { color: Palette.navy800, fontWeight: Typography.fontWeights.semibold },
  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  badgeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Palette.slate300,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    minHeight: 36,
  },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  fieldError: { color: '#B91C1C', fontSize: Typography.fontSizes.sm, marginTop: Spacing.xs },
  formError: {
    color: '#B91C1C',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    fontSize: Typography.fontSizes.sm,
  },
  footnote: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, lineHeight: 17 },
});
