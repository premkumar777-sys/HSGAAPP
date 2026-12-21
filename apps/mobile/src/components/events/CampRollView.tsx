import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, ErrorState, LoadingIndicator, TextInput } from '@/components/ui';
import { LocationVerificationSheet } from '@/components/attendance';
import { useCampRolls } from '@/hooks/use-camp-rolls';
import { OfflineError } from '@/lib/network';
import { campRollQueue, newRollId, type RollOutcome } from '@/services/campRollQueue';
import { type EventDetail, eventService, formatEventDate, type RollEntry } from '@/services/eventService';
import { offlineStore } from '@/services/offlineStore';
import type { AttendanceSession, LocationEvidence } from '@/services/types';

type Mark = 'present' | 'absent';

const savedTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * Today's camp roll: present/absent for registered members not yet marked
 * today, then one location reading (checked again on the server against the
 * event site). The roll is saved on the phone first and sent at once, or,
 * without signal, when the signal returns. Without signal the member list is
 * the one this phone saved when it last had signal. Members already marked
 * can be corrected, with a reason, when there is signal.
 */
export const CampRollView: React.FC<{ event: EventDetail; userId: string; onClose: (message?: string) => void }> = ({
  event,
  userId,
  onClose,
}) => {
  const [step, setStep] = useState<'roster' | 'location' | 'done' | 'saved'>('roster');
  const [sheet, setSheet] = useState<RollEntry[] | null>(null);
  /** When the list came from the phone (no signal): when it was saved. */
  const [fromPhone, setFromPhone] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<RollOutcome | null>(null);
  const [savedCounts, setSavedCounts] = useState({ present: 0, absent: 0 });
  /** The roll saved on the phone without signal, followed while this screen is open. */
  const [savedId, setSavedId] = useState<string | null>(null);
  const [correcting, setCorrecting] = useState<RollEntry | null>(null);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');

  // Rolls for today still on the phone: their members are not marked again.
  const rolls = useCampRolls(userId);
  const onPhone = new Map<string, Mark>();
  for (const roll of rolls) {
    if (roll.eventId === event.id && roll.date === event.today && roll.state === 'waiting') {
      for (const m of roll.marks) onPhone.set(m.memberId, m.status);
    }
  }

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

  const applySheet = useCallback((rows: RollEntry[], savedAt: string | null) => {
    setSheet(rows);
    setFromPhone(savedAt);
    setMarks((prev) => {
      const next: Record<string, Mark> = {};
      for (const r of rows) if (r.status === null) next[r.memberId] = prev[r.memberId] ?? 'present';
      return next;
    });
    setLoadError(null);
  }, []);

  /** From the server, saved on the phone for later; without signal, the list the phone saved. */
  const fetchSheet = useCallback(async (): Promise<{ rows: RollEntry[]; savedAt: string | null }> => {
    try {
      const rows = await eventService.rollSheet(event.id, event.today);
      void offlineStore.saveRoster(userId, event.id, event.today, rows);
      return { rows, savedAt: null };
    } catch (err) {
      if (!(err instanceof OfflineError)) throw err;
      const saved = (await offlineStore.loadEvent(userId, event.id))?.roster;
      if (!saved) {
        throw new Error(
          'No signal, and this camp’s member list is not saved on this phone yet. Open the camp once with signal before you go.',
        );
      }
      // Marks saved for another day do not apply today.
      const rows = saved.rows.map((r) => (saved.date === event.today ? r : { ...r, status: null, recordId: null }));
      return { rows, savedAt: saved.savedAt };
    }
  }, [event.id, event.today, userId]);

  const loadSheet = useCallback(async () => {
    try {
      const { rows, savedAt } = await fetchSheet();
      applySheet(rows, savedAt);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load the camp roll.');
    }
  }, [applySheet, fetchSheet]);

  useEffect(() => {
    let active = true;
    fetchSheet()
      .then(({ rows, savedAt }) => {
        if (active) applySheet(rows, savedAt);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Unable to load the camp roll.');
      });
    return () => {
      active = false;
    };
  }, [applySheet, fetchSheet]);

  const unmarked = (sheet ?? []).filter((r) => r.status === null && !onPhone.has(r.memberId));
  const waiting = (sheet ?? []).filter((r) => r.status === null && onPhone.has(r.memberId));
  const marked = (sheet ?? []).filter((r) => r.status !== null);

  const submit = async (location: LocationEvidence | null) => {
    setSubmitError('');
    setStep('roster');
    setBusy(true);
    const id = newRollId();
    const rollMarks = unmarked.map((r) => ({
      memberId: r.memberId,
      fullName: r.fullName,
      status: marks[r.memberId] ?? ('present' as Mark),
    }));
    try {
      // Saved on the phone first, so nothing is lost if the signal drops while sending.
      await campRollQueue.add({
        id,
        userId,
        eventId: event.id,
        eventTitle: event.title,
        date: event.today,
        marks: rollMarks,
        location: location
          ? {
              latitude: location.latitude,
              longitude: location.longitude,
              accuracy_m: Math.round(location.accuracy * 10) / 10,
              device_time: new Date(location.timestamp).toISOString(),
              mocked: location.mocked ?? null,
            }
          : null,
        takenAt: new Date().toISOString(),
      });
    } catch {
      setSubmitError('Could not save the roll on this phone. Try again.');
      setBusy(false);
      return;
    }
    const result = await campRollQueue.send(id);
    setBusy(false);
    if (result.kind === 'sent') {
      setOutcome(result.outcome);
      setStep('done');
    } else if (result.kind === 'waiting') {
      setSavedId(id);
      setSavedCounts({
        present: rollMarks.filter((m) => m.status === 'present').length,
        absent: rollMarks.filter((m) => m.status === 'absent').length,
      });
      setStep('saved');
    } else {
      // Refused while the leader is here: show why, as before, and keep nothing.
      await campRollQueue.remove(id);
      setSubmitError(result.message);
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
      setSubmitError(
        err instanceof OfflineError
          ? 'Changes need signal. Try again when you have a connection.'
          : err instanceof Error
            ? err.message
            : 'Could not correct the mark.',
      );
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

  // Saved without signal, then sent (or refused) while this screen is open.
  const savedRoll = savedId ? rolls.find((r) => r.id === savedId) : undefined;
  if (step === 'saved' && savedRoll && savedRoll.state !== 'waiting') {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        {savedRoll.state === 'sent' && savedRoll.outcome ? (
          <RollOutcomeCard outcome={savedRoll.outcome} title="Signal is back: camp roll sent" />
        ) : (
          <Card style={styles.card}>
            <Text style={styles.title}>Camp roll not saved</Text>
            <Text style={styles.error}>{savedRoll.error}</Text>
          </Card>
        )}
        <Button
          label="Back to the event"
          onPress={() =>
            onClose(
              savedRoll.outcome && !savedRoll.outcome.blocked
                ? `Camp roll sent: ${savedRoll.outcome.present} present, ${savedRoll.outcome.absent} absent.`
                : undefined,
            )
          }
        />
      </ScrollView>
    );
  }

  if (step === 'saved') {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.card}>
          <Text style={styles.title}>Camp roll saved on this phone</Text>
          <Text style={styles.body}>
            {savedCounts.present} present, {savedCounts.absent} absent.
          </Text>
          <Text style={styles.body}>
            There is no signal, so it has not been sent yet. The app sends it by itself when the signal returns, while
            the app is open. Stay signed in until it is sent.
          </Text>
          <Text style={styles.muted}>Your location at the site was recorded now and is checked when it is sent.</Text>
          <Button
            label="Back to the event"
            onPress={() => onClose(`Camp roll saved on this phone: ${savedCounts.present} present, ${savedCounts.absent} absent. It will be sent when there is signal.`)}
          />
        </Card>
      </ScrollView>
    );
  }

  if (step === 'done' && outcome) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <RollOutcomeCard outcome={outcome} />
        <Button
          label="Back to the event"
          onPress={() =>
            onClose(outcome.blocked ? undefined : `Camp roll saved: ${outcome.present} present, ${outcome.absent} absent.`)
          }
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>
        {event.title} · {formatEventDate(event.today)}
      </Text>
      {fromPhone ? (
        <View style={styles.offline} accessibilityRole="alert">
          <Text style={styles.offlineText}>
            No signal. This is the member list saved on this phone on {savedTime(fromPhone)}. Your roll is saved on the
            phone and sent when the signal returns.
          </Text>
        </View>
      ) : null}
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
              <Text style={styles.body}>
                {waiting.length > 0 ? 'Everyone registered is marked for today on this phone.' : 'Everyone registered is marked for today.'}
              </Text>
              <Button label="Back to the event" variant="outline" onPress={() => onClose()} />
            </Card>
          )}

          {waiting.length > 0 ? (
            <Card style={styles.card}>
              <Text style={styles.section}>Saved on this phone, waiting to send ({waiting.length})</Text>
              {waiting.map((r) => (
                <View key={r.memberId} style={styles.row}>
                  <View style={styles.flex}>
                    <Text style={styles.body}>{r.fullName}</Text>
                    <Text style={styles.muted}>
                      {onPhone.get(r.memberId) === 'present' ? 'Present' : 'Absent'} · {r.unitName}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          ) : null}

          {marked.length > 0 ? (
            <Card style={styles.card}>
              <Text style={styles.section}>Already marked today ({marked.length})</Text>
              {fromPhone ? <Text style={styles.muted}>Changes need signal.</Text> : null}
              {marked.map((r) => (
                <View key={r.memberId} style={styles.gap}>
                  <View style={styles.row}>
                    <View style={styles.flex}>
                      <Text style={styles.body}>{r.fullName}</Text>
                      <Text style={styles.muted}>
                        {r.status === 'present' ? 'Present' : 'Absent'} · {r.unitName}
                      </Text>
                    </View>
                    {fromPhone ? null : (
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
                    )}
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

/** What the server did with a roll: saved counts, the location check, and marks it did not use. */
export const RollOutcomeCard: React.FC<{ outcome: RollOutcome; title?: string }> = ({ outcome, title }) => {
  const where =
    outcome.geofenceResult === 'inside'
      ? 'Taken at the site.'
      : outcome.geofenceResult === 'no_geofence'
        ? 'This event has no site location, so the location was not checked.'
        : outcome.geofenceResult === 'outside'
          ? `Taken ${Math.round(outcome.distanceM ?? 0)} m from the site (allowed ${outcome.radiusM} m).`
          : 'Taken without a location.';
  return (
    <Card style={styles.card}>
      <Text style={styles.title}>{title ?? (outcome.blocked ? 'Camp roll not saved' : 'Camp roll saved')}</Text>
      {outcome.blocked ? (
        <Text style={styles.body}>
          {where} The HSGA rule refuses a roll away from the site. Go to the site and take it again.
        </Text>
      ) : (
        <>
          <Text style={styles.body}>
            {outcome.present} present, {outcome.absent} absent.
          </Text>
          <Text
            style={outcome.geofenceResult === 'inside' || outcome.geofenceResult === 'no_geofence' ? styles.muted : styles.warn}>
            {where}
            {outcome.geofenceResult === 'outside' || outcome.geofenceResult === 'no_location'
              ? ' It is flagged for the organisers.'
              : ''}
          </Text>
          {outcome.skipped.length > 0 ? (
            <View style={styles.gap}>
              <Text style={styles.warn}>
                {outcome.skipped.length === 1
                  ? 'One mark from this phone was not used:'
                  : `${outcome.skipped.length} marks from this phone were not used:`}
              </Text>
              {outcome.skipped.map((s) => (
                <Text key={s.memberId} style={styles.body}>
                  {s.fullName}: you marked {s.marked}.{' '}
                  {s.reason === 'already_marked'
                    ? `Another roll arrived first and marked ${s.savedStatus ?? 'them'}. If that is wrong, use Change on today’s roll.`
                    : 'No longer registered for this event.'}
                </Text>
              ))}
            </View>
          ) : null}
        </>
      )}
    </Card>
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
  offline: {
    backgroundColor: Palette.warningBg,
    borderColor: Palette.warningBorder,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  offlineText: { fontSize: Typography.fontSizes.sm, color: Palette.warningText, lineHeight: Typography.lineHeights.sm },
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
