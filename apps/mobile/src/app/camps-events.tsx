import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, CheckSquare, CloudOff, ImageIcon, MapPin, Square, Tent, Users } from 'lucide-react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, Card, EmptyState, ErrorState, LoadingIndicator, StatusBadge } from '@/components/ui';
import { useAuth } from '@/auth/AuthContext';
import { CampRollNotice } from '@/components/events/CampRollSender';
import { CampRollView, RollOutcomeCard } from '@/components/events/CampRollView';
import { useCampRolls } from '@/hooks/use-camp-rolls';
import { OfflineError } from '@/lib/network';
import { campRollQueue } from '@/services/campRollQueue';
import {
  type EventCandidate,
  type EventDetail,
  type EventParticipant,
  type EventStatus,
  type EventSummary,
  eventService,
  formatDateRange,
  formatEventDate,
  KIND_LABELS,
  OPEN_TO_LABELS,
  placeLabel,
} from '@/services/eventService';
import { offlineStore } from '@/services/offlineStore';
import { todayIst } from '@/services/trainingService';

const STATUS: Record<EventStatus, { label: string; variant: 'success' | 'warning' | 'neutral' | 'info' }> = {
  draft: { label: 'Draft', variant: 'neutral' },
  submitted: { label: 'Waiting for approval', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  rejected: { label: 'Returned', variant: 'warning' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
  completed: { label: 'Completed', variant: 'info' },
};

/**
 * Camps and events in the leader's area. Opened with ?eventId=… it shows one
 * event: details, programme, registering the leader's members, and the daily
 * camp roll for the head and staff. Planning and approval are on the web portal.
 */
export default function CampsEventsScreen() {
  const params = useLocalSearchParams<{ eventId?: string }>();
  const eventId = typeof params.eventId === 'string' && params.eventId ? params.eventId : null;
  return eventId ? <EventScreen eventId={eventId} /> : <EventListScreen />;
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

const savedTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

let prepared: { userId: string; at: number } | null = null;

/**
 * Saves on the phone, for use without signal, the approved camps in the next
 * week that this user runs, with their member lists. At most every 10 minutes.
 */
async function prepareForOffline(userId: string, events: EventSummary[]): Promise<void> {
  if (prepared?.userId === userId && Date.now() - prepared.at < 10 * 60_000) return;
  prepared = { userId, at: Date.now() };
  const today = todayIst();
  const weekAhead = todayIst(7);
  for (const e of events) {
    if (e.status !== 'approved' || e.endsOn < today || e.startsOn > weekAhead) continue;
    try {
      const detail = await eventService.get(e.id);
      if (!detail.runsEvent) continue;
      await offlineStore.saveEvent(userId, detail);
      const day = detail.today > detail.startsOn ? detail.today : detail.startsOn;
      await offlineStore.saveRoster(userId, e.id, day, await eventService.rollSheet(e.id, day));
    } catch (err) {
      if (err instanceof OfflineError) {
        prepared = null;
        return;
      }
    }
  }
}

function EventListScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await eventService.list(when);
      setEvents(list);
      setSavedAt(null);
      setError(null);
      if (when === 'upcoming' && userId) {
        void offlineStore.saveEventList(userId, list);
        void prepareForOffline(userId, list);
      }
    } catch (err) {
      const saved = err instanceof OfflineError && when === 'upcoming' && userId ? await offlineStore.loadEventList(userId) : null;
      if (saved) {
        setEvents(saved.events);
        setSavedAt(saved.savedAt);
        setError(null);
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to load camps and events.');
    }
  }, [when, userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Showing the copy saved on the phone: try again every 30 seconds.
  useEffect(() => {
    if (!savedAt) return;
    const timer = setInterval(() => void load(), 30_000);
    return () => clearInterval(timer);
  }, [savedAt, load]);

  const switchTo = (next: 'upcoming' | 'past') => {
    if (next === when) return;
    setEvents(null);
    setWhen(next);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ headerTitle: 'Camps & Events' }} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }>
        {userId ? <CampRollNotice userId={userId} /> : null}
        {savedAt ? (
          <View style={styles.warning} accessibilityRole="alert">
            <Text style={styles.warningText}>No signal. Showing the camps saved on this phone on {savedTime(savedAt)}.</Text>
          </View>
        ) : null}
        <View style={styles.segment} accessibilityRole="tablist">
          {(['upcoming', 'past'] as const).map((t) => (
            <Pressable
              key={t}
              accessibilityRole="tab"
              accessibilityState={{ selected: when === t }}
              onPress={() => switchTo(t)}
              style={[styles.segmentItem, when === t && styles.segmentItemActive]}>
              <Text style={[styles.segmentText, when === t && styles.segmentTextActive]}>
                {t === 'upcoming' ? 'Upcoming' : 'Past'}
              </Text>
            </Pressable>
          ))}
        </View>

        {error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : events === null ? (
          <LoadingIndicator />
        ) : events.length === 0 ? (
          <EmptyState
            icon={<Tent size={32} color={Palette.slate400} />}
            title={when === 'upcoming' ? 'No upcoming camps or events' : 'No past events'}
            description="Approved camps and events in your area appear here. They are planned and approved on the web portal."
          />
        ) : (
          events.map((e) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityLabel={`${e.title}, ${formatDateRange(e.startsOn, e.endsOn)}`}
              onPress={() => router.push({ pathname: '/camps-events', params: { eventId: e.id } })}>
              <Card style={styles.card}>
                <View style={styles.rowTop}>
                  <Text style={[styles.title, styles.flex]}>{e.title}</Text>
                  <StatusBadge label={STATUS[e.status].label} variant={STATUS[e.status].variant} size="sm" />
                </View>
                <Text style={styles.muted}>
                  {KIND_LABELS[e.kind] ?? 'Event'} · {placeLabel(e)}
                </Text>
                <View style={styles.metaRow}>
                  <Calendar size={14} color={Palette.slate500} />
                  <Text style={styles.meta}>{formatDateRange(e.startsOn, e.endsOn)}</Text>
                </View>
                <View style={styles.metaRow}>
                  <MapPin size={14} color={Palette.slate500} />
                  <Text style={styles.meta}>{e.venue}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Users size={14} color={Palette.slate500} />
                  <Text style={styles.meta}>
                    {e.myUnitsRegistered > 0 ? `${e.myUnitsRegistered} of your members registered` : 'None of your members registered'}
                    {e.registrationOpen ? ' · registration open' : ''}
                  </Text>
                </View>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// One event
// ---------------------------------------------------------------------------

function EventScreen({ eventId }: { eventId: string }) {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  const [event, setEvent] = useState<EventDetail | null>(null);
  /** Set when there is no signal and the event shown is the copy saved on the phone. */
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [participants, setParticipants] = useState<EventParticipant[]>([]);
  const [candidates, setCandidates] = useState<EventCandidate[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState('');
  const [takingRoll, setTakingRoll] = useState(false);

  const load = useCallback(async () => {
    try {
      const detail = await eventService.get(eventId);
      const visible = detail.status === 'approved' || detail.status === 'completed' || detail.status === 'cancelled';
      const [people, choices] = await Promise.all([
        visible ? eventService.participants(eventId) : Promise.resolve([]),
        detail.canRegister ? eventService.candidates(eventId) : Promise.resolve([]),
      ]);
      setEvent(detail);
      setSavedAt(null);
      setParticipants(people);
      setCandidates(choices);
      setError(null);
      // Saved for the camp roll without signal, for those who run the camp.
      if (detail.runsEvent && userId) {
        void offlineStore.saveEvent(userId, detail);
        if (detail.status === 'approved' && detail.endsOn >= detail.today) {
          const day = detail.today > detail.startsOn ? detail.today : detail.startsOn;
          void eventService
            .rollSheet(eventId, day)
            .then((rows) => offlineStore.saveRoster(userId, eventId, day, rows))
            .catch(() => undefined);
        }
      }
    } catch (err) {
      const saved = err instanceof OfflineError && userId ? await offlineStore.loadEvent(userId, eventId) : null;
      if (saved) {
        // Today by this phone's clock; the server checks the day again when the roll is sent.
        const today = todayIst();
        const d = saved.detail;
        setEvent({
          ...d,
          today,
          canTakeRoll: d.runsEvent && d.status === 'approved' && today >= d.startsOn && today <= d.endsOn,
          canRegister: false,
        });
        setSavedAt(saved.savedAt);
        setError(null);
        return;
      }
      setError(
        err instanceof OfflineError
          ? 'No signal, and this camp is not saved on this phone. Open it once with signal before you go.'
          : err instanceof Error
            ? err.message
            : 'Unable to load this event.',
      );
    }
  }, [eventId, userId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Showing the copy saved on the phone: try again every 30 seconds.
  useEffect(() => {
    if (!savedAt) return;
    const timer = setInterval(() => void load(), 30_000);
    return () => clearInterval(timer);
  }, [savedAt, load]);

  // A roll from this phone was sent (or refused): show the camp as it is now.
  const waitingHere = useCampRolls(userId).filter((r) => r.eventId === eventId && r.state === 'waiting').length;
  const lastWaiting = useRef(waitingHere);
  useEffect(() => {
    if (waitingHere < lastWaiting.current) {
      setNotice('');
      void load();
    }
    lastWaiting.current = waitingHere;
  }, [waitingHere, load]);

  const done = (message: string) => {
    setNotice(message);
    void load();
  };

  if (error && !event) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ headerTitle: 'Event' }} />
        <View style={styles.content}>
          <ErrorState message={error} onRetry={() => void load()} />
        </View>
      </SafeAreaView>
    );
  }
  if (!event) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ headerTitle: 'Event' }} />
        <LoadingIndicator />
      </SafeAreaView>
    );
  }

  if (takingRoll) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ headerTitle: 'Camp roll' }} />
        <CampRollView
          event={event}
          userId={userId}
          onClose={(message) => {
            setTakingRoll(false);
            if (message) done(message);
          }}
        />
      </SafeAreaView>
    );
  }

  const times = [event.startTime && `Reporting ${event.startTime}`, event.endTime && `closing ${event.endTime}`]
    .filter(Boolean)
    .join(', ');
  const days: string[] = [];
  for (let d = new Date(`${event.startsOn}T00:00:00Z`); d <= new Date(`${event.endsOn}T00:00:00Z`); d = new Date(d.getTime() + 86_400_000)) {
    days.push(d.toISOString().slice(0, 10));
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ headerTitle: event.code }} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }>
        <View style={styles.gapXs}>
          <Text style={styles.heading}>{event.title}</Text>
          <Text style={styles.muted}>
            {KIND_LABELS[event.kind] ?? 'Event'} · {placeLabel(event)} · {OPEN_TO_LABELS[event.openTo]}
          </Text>
          <View style={styles.badgeRow}>
            <StatusBadge label={STATUS[event.status].label} variant={STATUS[event.status].variant} />
          </View>
        </View>

        {savedAt ? (
          <View style={[styles.warning, styles.titleRow]} accessibilityRole="alert">
            <CloudOff size={16} color={Palette.warningText} />
            <Text style={[styles.warningText, styles.flex]}>
              No signal. Showing this camp as saved on this phone on {savedTime(savedAt)}. The camp roll still works.
            </Text>
          </View>
        ) : null}
        {notice ? (
          <View style={styles.notice} accessibilityRole="alert">
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
        {event.status === 'cancelled' ? (
          <View style={styles.warning}>
            <Text style={styles.warningText}>Cancelled: {event.cancelReason}</Text>
          </View>
        ) : null}

        {event.canTakeRoll ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Camp roll · {formatEventDate(event.today)}</Text>
            <Text style={styles.muted}>
              {event.latitude !== null
                ? `Take it at the site. Your location is checked once, within ${event.radiusM} m of the site.`
                : 'No site location was set for this event, so the location is not checked.'}{' '}
              Works without signal: the roll is saved on this phone and sent when the signal returns.
            </Text>
            <Button label="Take today's camp roll" onPress={() => { setNotice(''); setTakingRoll(true); }} style={styles.alignStart} />
          </Card>
        ) : null}

        {userId ? <PhoneRollsCard eventId={event.id} userId={userId} /> : null}

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Details</Text>
          <Detail label="Dates" value={formatDateRange(event.startsOn, event.endsOn)} sub={times} />
          <Detail label="Venue" value={event.venue} />
          <Detail
            label="Registered"
            value={`${event.registered}${event.capacity ? ` of ${event.capacity} places` : ''}`}
            sub={event.status === 'approved' ? `Registration ${event.registrationOpen ? 'closes' : 'closed'} ${formatEventDate(event.registrationClosesOn ?? event.startsOn)}` : ''}
          />
          {event.headName ? <Detail label="Camp head" value={event.headName} /> : null}
          {event.staff.length > 0 ? (
            <Detail label="Staff" value={event.staff.map((s) => (s.duty ? `${s.name} (${s.duty})` : s.name)).join(', ')} />
          ) : null}
          {event.description ? <Detail label="About" value={event.description} /> : null}
          {event.requirements ? <Detail label="Bring" value={event.requirements} /> : null}
          {event.emergencyContacts ? <Detail label="Medical and emergency contacts" value={event.emergencyContacts} /> : null}
        </Card>

        {event.schedule.length > 0 ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Programme</Text>
            {days
              .filter((d) => event.schedule.some((i) => i.day === d))
              .map((d) => (
                <View key={d} style={styles.gapXs}>
                  <Text style={styles.dayLabel}>
                    Day {days.indexOf(d) + 1} · {formatEventDate(d)}
                  </Text>
                  {event.schedule
                    .filter((i) => i.day === d)
                    .map((i) => (
                      <View key={i.id} style={styles.programmeRow}>
                        <Text style={styles.programmeTime}>
                          {i.startsAt ?? ''}
                          {i.endsAt ? `–${i.endsAt}` : ''}
                        </Text>
                        <View style={styles.flex}>
                          <Text style={styles.body}>{i.title}</Text>
                          {i.details ? <Text style={styles.muted}>{i.details}</Text> : null}
                        </View>
                      </View>
                    ))}
                </View>
              ))}
          </Card>
        ) : null}

        {event.canRegister ? <RegisterCard event={event} candidates={candidates} onDone={done} /> : null}

        {!savedAt && (event.status === 'approved' || event.status === 'completed' || event.status === 'cancelled') ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>{event.runsEvent ? 'Participants' : 'Your members taking part'}</Text>
            {participants.length === 0 ? <Text style={styles.muted}>No one registered yet.</Text> : null}
            {participants.map((p) => (
              <View key={p.id} style={styles.personRow}>
                <View style={styles.flex}>
                  <Text style={styles.body}>{p.fullName}</Text>
                  <Text style={styles.muted}>
                    {p.memberCode} · {p.unitName}
                    {event.runsEvent ? `, ${p.schoolName}` : ''}
                    {p.daysPresent > 0 ? ` · present ${p.daysPresent} day${p.daysPresent === 1 ? '' : 's'}` : ''}
                  </Text>
                </View>
                {event.status === 'approved' && event.today <= event.endsOn ? (
                  <Button
                    label="Withdraw"
                    variant="ghost"
                    size="sm"
                    accessibilityLabel={`Withdraw ${p.fullName}`}
                    onPress={() =>
                      Alert.alert('Withdraw member', `Withdraw ${p.fullName} from ${event.title}?`, [
                        { text: 'Keep', style: 'cancel' },
                        {
                          text: 'Withdraw',
                          style: 'destructive',
                          onPress: () =>
                            void eventService
                              .withdraw(event.id, p.id)
                              .then(() => done(`${p.fullName} withdrawn.`))
                              .catch((err: unknown) => setNotice(err instanceof Error ? err.message : 'Could not withdraw.')),
                        },
                      ])
                    }
                  />
                ) : null}
              </View>
            ))}
          </Card>
        ) : null}

        {event.seeDocuments && !savedAt ? (
          <Card style={styles.card}>
            <View style={styles.titleRow}>
              <ImageIcon size={18} color={Palette.navy800} />
              <Text style={styles.sectionTitle}>Photos & documents</Text>
            </View>
            <Text style={styles.muted}>
              {event.addDocuments
                ? 'Add camp photos, the venue permission letter and other files.'
                : 'Camp photos, the venue permission letter and other files.'}
            </Text>
            <Button
              label="Open photos & documents"
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: '/documents',
                  params: {
                    ownerType: 'event',
                    ownerId: event.id,
                    name: event.title,
                    canAdd: event.addDocuments ? '1' : '0',
                  },
                })
              }
            />
          </Card>
        ) : null}

        <Text style={styles.footer}>Planning, approval, staff and the final report are on the web portal.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Camp rolls for this event taken on this phone: waiting for signal, refused
 * by the server (with the reason), or sent late or with marks not used.
 */
function PhoneRollsCard({ eventId, userId }: { eventId: string; userId: string }) {
  const rolls = useCampRolls(userId).filter((r) => r.eventId === eventId);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const waiting = rolls.filter((r) => r.state === 'waiting');
  const failed = rolls.filter((r) => r.state === 'failed');
  // Sent ones worth a look: sent well after they were taken, refused for the location, or with marks not used.
  const sent = rolls.filter(
    (r) =>
      r.state === 'sent' &&
      r.outcome &&
      (r.outcome.blocked ||
        r.outcome.skipped.length > 0 ||
        new Date(r.sentAt ?? r.takenAt).getTime() - new Date(r.takenAt).getTime() > 30 * 60_000),
  );
  if (waiting.length === 0 && failed.length === 0 && sent.length === 0) return null;

  const sendNow = async () => {
    setSending(true);
    setMessage('');
    await campRollQueue.sendWaiting(userId);
    const left = (await campRollQueue.list(userId)).filter((r) => r.eventId === eventId && r.state === 'waiting');
    setMessage(left.length > 0 ? 'Still no signal. The app keeps trying while it is open.' : '');
    setSending(false);
  };

  const count = (r: (typeof rolls)[number]) =>
    `${r.marks.filter((m) => m.status === 'present').length} present, ${r.marks.filter((m) => m.status === 'absent').length} absent`;

  return (
    <Card style={styles.card}>
      <Text style={styles.sectionTitle}>Camp rolls on this phone</Text>
      {waiting.map((r) => (
        <View key={r.id} style={styles.gapXs}>
          <Text style={styles.body}>
            {formatEventDate(r.date)}: {count(r)}
          </Text>
          <Text style={styles.muted}>Taken {savedTime(r.takenAt)}. Waiting for signal to send.</Text>
        </View>
      ))}
      {waiting.length > 0 ? (
        <>
          {message ? <Text style={styles.warningText}>{message}</Text> : null}
          <Button label="Send now" variant="outline" onPress={() => void sendNow()} loading={sending} style={styles.alignStart} />
        </>
      ) : null}
      {failed.map((r) => (
        <View key={r.id} style={styles.gapXs}>
          <Text style={styles.body}>
            {formatEventDate(r.date)}: {count(r)}
          </Text>
          <Text style={styles.errorText}>Not saved: {r.error}</Text>
          <Button
            label="Remove from this phone"
            variant="ghost"
            size="sm"
            style={styles.alignStart}
            onPress={() =>
              Alert.alert(
                'Remove this roll',
                'It was not saved on the server. Take the roll again if you still need it.',
                [
                  { text: 'Keep', style: 'cancel' },
                  { text: 'Remove', style: 'destructive', onPress: () => void campRollQueue.remove(r.id) },
                ],
              )
            }
          />
        </View>
      ))}
      {sent.map((r) =>
        r.outcome ? (
          <View key={r.id} style={styles.gapXs}>
            <RollOutcomeCard
              outcome={r.outcome}
              title={`${formatEventDate(r.date)}: sent ${savedTime(r.sentAt ?? r.takenAt)}`}
            />
            <Button
              label="Dismiss"
              variant="ghost"
              size="sm"
              style={styles.alignStart}
              onPress={() => void campRollQueue.remove(r.id)}
            />
          </View>
        ) : null,
      )}
    </Card>
  );
}

function Detail({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.body}>{value}</Text>
      {sub ? <Text style={styles.muted}>{sub}</Text> : null}
    </View>
  );
}

function RegisterCard({
  event,
  candidates,
  onDone,
}: {
  event: EventDetail;
  candidates: EventCandidate[];
  onDone: (message: string) => void;
}) {
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = candidates.filter((c) => !c.registered);

  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const register = async () => {
    setError('');
    setBusy(true);
    try {
      const count = await eventService.register(event.id, [...chosen]);
      setChosen(new Set());
      onDone(`${count} member${count === 1 ? '' : 's'} registered.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not register.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.sectionTitle}>Register your members</Text>
      {open.length === 0 ? (
        <Text style={styles.muted}>
          {candidates.length === 0
            ? 'None of your members can take part in this event.'
            : 'All of your eligible members are registered.'}
        </Text>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={() => setChosen(chosen.size === open.length ? new Set() : new Set(open.map((c) => c.id)))}>
            <Text style={styles.link}>{chosen.size === open.length ? 'Clear all' : `Choose all ${open.length}`}</Text>
          </Pressable>
          {open.map((c) => {
            const on = chosen.has(c.id);
            return (
              <Pressable
                key={c.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${c.fullName}, ${c.unitName}`}
                onPress={() => toggle(c.id)}
                style={styles.checkRow}>
                {on ? <CheckSquare size={22} color={Palette.navy800} /> : <Square size={22} color={Palette.slate400} />}
                <View style={styles.flex}>
                  <Text style={styles.body}>{c.fullName}</Text>
                  <Text style={styles.muted}>
                    {c.memberCode} · {c.unitName}
                  </Text>
                </View>
              </Pressable>
            );
          })}
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          <Button
            label={chosen.size === 0 ? 'Choose members to register' : `Register ${chosen.size} member${chosen.size === 1 ? '' : 's'}`}
            onPress={() => void register()}
            loading={busy}
            disabled={chosen.size === 0}
          />
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.slate50 },
  container: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.huge },
  flex: { flex: 1 },
  gapXs: { gap: Spacing.xs },
  card: { padding: Spacing.lg, gap: Spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  title: { fontSize: Typography.fontSizes.md, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  heading: { fontSize: Typography.fontSizes.xl, fontWeight: Typography.fontWeights.bold, color: Palette.slate900 },
  sectionTitle: { fontSize: Typography.fontSizes.md, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  body: { fontSize: Typography.fontSizes.sm, color: Palette.slate900, lineHeight: Typography.lineHeights.sm },
  muted: { fontSize: Typography.fontSizes.sm, color: Palette.slate600, lineHeight: Typography.lineHeights.sm },
  meta: { fontSize: Typography.fontSizes.sm, color: Palette.slate700, flex: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  badgeRow: { flexDirection: 'row', marginTop: Spacing.xs },
  alignStart: { alignSelf: 'flex-start' },
  segment: { flexDirection: 'row', backgroundColor: Palette.slate100, borderRadius: BorderRadius.md, padding: Spacing.xxs },
  segmentItem: { flex: 1, minHeight: TouchTarget.minHeight - 8, alignItems: 'center', justifyContent: 'center', borderRadius: BorderRadius.sm },
  segmentItemActive: { backgroundColor: Palette.white },
  segmentText: { fontSize: Typography.fontSizes.sm, color: Palette.slate600, fontWeight: Typography.fontWeights.medium },
  segmentTextActive: { color: Palette.navy800, fontWeight: Typography.fontWeights.semibold },
  detail: { gap: Spacing.xxs, paddingVertical: Spacing.xs },
  detailLabel: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, textTransform: 'uppercase', letterSpacing: 0.5 },
  dayLabel: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: Spacing.xs },
  programmeRow: { flexDirection: 'row', gap: Spacing.md, paddingVertical: Spacing.xs, borderTopWidth: 1, borderTopColor: Palette.slate100 },
  programmeTime: { width: 92, fontSize: Typography.fontSizes.sm, color: Palette.slate500 },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xs, borderTopWidth: 1, borderTopColor: Palette.slate100 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget.minHeight },
  link: { color: Palette.navy700, fontSize: Typography.fontSizes.sm, textDecorationLine: 'underline' },
  notice: { backgroundColor: Palette.successBg, borderColor: Palette.successBorder, borderWidth: 1, borderRadius: BorderRadius.md, padding: Spacing.md },
  noticeText: { color: Palette.successText, fontSize: Typography.fontSizes.sm },
  warning: { backgroundColor: Palette.warningBg, borderColor: Palette.warningBorder, borderWidth: 1, borderRadius: BorderRadius.md, padding: Spacing.md },
  warningText: { color: Palette.warningText, fontSize: Typography.fontSizes.sm },
  errorText: { color: Palette.dangerText, fontSize: Typography.fontSizes.sm },
  footer: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, textAlign: 'center' },
});
