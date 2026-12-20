import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, ErrorState, LoadingIndicator, TextInput } from '@/components/ui';
import { LocationVerificationSheet } from '@/components/attendance';
import { type EventDetail, eventService, formatEventDate, type RollEntry, type RollResult } from '@/services/eventService';
import type { AttendanceSession, LocationEvidence } from '@/services/types';

type Mark = 'present' | 'absent';

/**
 * Today's camp roll: present/absent for registered members not yet marked
 * today, then one location reading (checked again on the server against the
 * event site) sent with the marks. Members already marked can be corrected,
 * with a reason, without a new location reading.
 */
export const CampRollView: React.FC<{ event: EventDetail; onClose: (message?: string) => void }> = ({
  event,
  onClose,
}) => {
  const [step, setStep] = useState<'roster' | 'location' | 'done'>('roster');
  const [sheet, setSheet] = useState<RollEntry[] | null>(null);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RollResult | null>(null);
  const [correcting, setCorrecting] = useState<RollEntry | null>(null);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');

  // The location sheet is shared with unit attendance; it reads these fields.
  const session: AttendanceSession = {
    id: event.id,
    unitId: event.id,
    unitName: event.title,
    title: 'Camp roll',
    date: event.today,
    displayDate: formatEventDate(event.today),
    status: 'not_marked',
    memberCount: event.registered,
    geofenceRadiusMetres: event.radiusM,
    geofenceLocationName: event.venue,
    isGeofenceActive: event.latitude !== null && event.longitude !== null,
    latitude: event.latitude ?? 0,
    longitude: event.longitude ?? 0,
    geofenceMode: event.geofenceMode,
  };

  const applySheet = useCallback((rows: RollEntry[]) => {
    setSheet(rows);
    setMarks((prev) => {
      const next: Record<string, Mark> = {};
      for (const r of rows) if (r.status === null) next[r.memberId] = prev[r.memberId] ?? 'present';
      return next;
    });
    setLoadError(null);
  }, []);

  const loadSheet = useCallback(async () => {
    try {
      applySheet(await eventService.rollSheet(event.id, event.today));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load the camp roll.');
    }
  }, [applySheet, event.id, event.today]);

  useEffect(() => {
    let active = true;
    eventService
      .rollSheet(event.id, event.today)
      .then((rows) => {
        if (active) applySheet(rows);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Unable to load the camp roll.');
      });
    return () => {
      active = false;
    };
  }, [applySheet, event.id, event.today]);

  const unmarked = (sheet ?? []).filter((r) => r.status === null);
  const marked = (sheet ?? []).filter((r) => r.status !== null);

  const submit = async (location: LocationEvidence | null) => {
    setSubmitError('');
    setStep('roster');
    setBusy(true);
    try {
      const res = await eventService.submitRoll(
        event.id,
        event.today,
        unmarked.map((r) => ({ memberId: r.memberId, status: marks[r.memberId] ?? 'present' })),
        location,
      );
      setResult(res);
      setStep('done');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not save the camp roll.');
    } finally {
      setBusy(false);
    }
  };

  const saveCorrection = async () => {
    if (!correcting?.recordId) return;
    if (reason.trim().length < 3) {
      setSubmitError('Give the reason for the correction.');
      return;
    }
    setSubmitError('');
    setBusy(true);
    try {
      const to: Mark = correcting.status === 'present' ? 'absent' : 'present';
      await eventService.correct(correcting.recordId, to, reason.trim());
      setNotice(`${correcting.fullName} changed to ${to}.`);
      setCorrecting(null);
      setReason('');
      await loadSheet();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not correct the mark.');
    } finally {
      setBusy(false);
    }
  };

  if (step === 'location') {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <LocationVerificationSheet
          session={session}
          placeWord="site"
          continueLabel="Submit the camp roll"
          onVerificationComplete={(evidence) => void submit(evidence)}
          onCancel={() => setStep('roster')}
        />
      </ScrollView>
    );
  }

  if (step === 'done' && result) {
    const where =
      result.geofenceResult === 'inside'
        ? 'Taken at the site.'
        : result.geofenceResult === 'no_geofence'
          ? 'This event has no site location, so the location was not checked.'
          : result.geofenceResult === 'outside'
            ? `Taken ${Math.round(result.distanceM ?? 0)} m from the site (allowed ${result.radiusM} m).`
            : 'Taken without a location.';
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Text style={styles.title}>{result.blocked ? 'Camp roll not saved' : 'Camp roll saved'}</Text>
          {result.blocked ? (
            <Text style={styles.body}>
              {where} The HSGA rule refuses a roll away from the site. Go to the site and take it again.
            </Text>
          ) : (
            <>
              <Text style={styles.body}>
                {result.present} present, {result.absent} absent.
              </Text>
              <Text style={result.geofenceResult === 'inside' || result.geofenceResult === 'no_geofence' ? styles.muted : styles.warn}>
                {where}
                {result.geofenceResult === 'outside' || result.geofenceResult === 'no_location'
                  ? ' It is flagged for the organisers.'
                  : ''}
              </Text>
            </>
          )}
          <Button
            label="Back to the event"
            onPress={() => onClose(result.blocked ? undefined : `Camp roll saved: ${result.present} present, ${result.absent} absent.`)}
          />
        </Card>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>
        {event.title} · {formatEventDate(event.today)}
      </Text>
      {notice ? <Text style={styles.success}>{notice}</Text> : null}
      {loadError ? (
        <ErrorState message={loadError} onRetry={() => void loadSheet()} />
      ) : sheet === null ? (
        <LoadingIndicator />
      ) : sheet.length === 0 ? (
        <Card style={styles.card}>
          <Text style={styles.body}>No members are registered for this event.</Text>
          <Button label="Back" variant="outline" onPress={() => onClose()} />
        </Card>
      ) : (
        <>
          {unmarked.length > 0 ? (
            <Card style={styles.card}>
              <Text style={styles.section}>Mark the roll ({unmarked.length})</Text>
              {unmarked.map((r) => (
                <View key={r.memberId} style={styles.row}>
                  <View style={styles.flex}>
                    <Text style={styles.body}>{r.fullName}</Text>
                    <Text style={styles.muted}>
                      {r.memberCode} · {r.unitName}
                    </Text>
                  </View>
                  {(['present', 'absent'] as const).map((m) => {
                    const on = (marks[r.memberId] ?? 'present') === m;
                    return (
                      <Pressable
                        key={m}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        accessibilityLabel={`${r.fullName} ${m}`}
                        onPress={() => setMarks((prev) => ({ ...prev, [r.memberId]: m }))}
                        style={[styles.choice, on && (m === 'present' ? styles.choicePresent : styles.choiceAbsent)]}>
                        <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{m === 'present' ? 'P' : 'A'}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
              {submitError && !correcting ? <Text style={styles.error}>{submitError}</Text> : null}
              <Button
                label={`Submit: ${unmarked.filter((r) => (marks[r.memberId] ?? 'present') === 'present').length} present, ${
                  unmarked.filter((r) => marks[r.memberId] === 'absent').length
                } absent`}
                onPress={() => {
                  setSubmitError('');
                  setStep('location');
                }}
                loading={busy}
              />
            </Card>
          ) : (
            <Card style={styles.card}>
              <Text style={styles.body}>Everyone registered is marked for today.</Text>
              <Button label="Back to the event" variant="outline" onPress={() => onClose()} />
            </Card>
          )}

          {marked.length > 0 ? (
            <Card style={styles.card}>
              <Text style={styles.section}>Already marked today ({marked.length})</Text>
              {marked.map((r) => (
                <View key={r.memberId} style={styles.gap}>
                  <View style={styles.row}>
                    <View style={styles.flex}>
                      <Text style={styles.body}>{r.fullName}</Text>
                      <Text style={styles.muted}>
                        {r.status === 'present' ? 'Present' : 'Absent'} · {r.unitName}
                      </Text>
                    </View>
                    <Button
                      label="Change"
                      variant="ghost"
                      size="sm"
                      accessibilityLabel={`Change ${r.fullName}'s mark`}
                      onPress={() => {
                        setSubmitError('');
                        setReason('');
                        setCorrecting(r);
                      }}
                    />
                  </View>
                  {correcting?.memberId === r.memberId ? (
                    <View style={styles.gap}>
                      <TextInput
                        label={`Reason for changing to ${r.status === 'present' ? 'absent' : 'present'}`}
                        value={reason}
                        onChangeText={setReason}
                        maxLength={500}
                      />
                      {submitError ? <Text style={styles.error}>{submitError}</Text> : null}
                      <View style={styles.actions}>
                        <Button label="Save change" size="sm" onPress={() => void saveCorrection()} loading={busy} />
                        <Button label="Cancel" size="sm" variant="ghost" onPress={() => setCorrecting(null)} />
                      </View>
                    </View>
                  ) : null}
                </View>
              ))}
            </Card>
          ) : null}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.huge },
  card: { padding: Spacing.lg, gap: Spacing.sm },
  flex: { flex: 1 },
  gap: { gap: Spacing.sm },
  title: { fontSize: Typography.fontSizes.lg, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  section: { fontSize: Typography.fontSizes.md, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  body: { fontSize: Typography.fontSizes.sm, color: Palette.slate900, lineHeight: Typography.lineHeights.sm },
  muted: { fontSize: Typography.fontSizes.sm, color: Palette.slate600 },
  warn: { fontSize: Typography.fontSizes.sm, color: Palette.warningText },
  success: { fontSize: Typography.fontSizes.sm, color: Palette.successText },
  error: { fontSize: Typography.fontSizes.sm, color: Palette.dangerText },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: TouchTarget.minHeight },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  choice: {
    width: TouchTarget.minHeight,
    height: TouchTarget.minHeight,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate300,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choicePresent: { backgroundColor: Palette.green700, borderColor: Palette.green700 },
  choiceAbsent: { backgroundColor: Palette.dangerText, borderColor: Palette.dangerText },
  choiceText: { fontSize: Typography.fontSizes.md, fontWeight: Typography.fontWeights.semibold, color: Palette.slate600 },
  choiceTextOn: { color: Palette.white },
});
