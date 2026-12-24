import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { MapPin } from 'lucide-react-native';

import {
  CheckInCard,
  CheckInResultCard,
  LocationVerificationSheet,
  MyAttendanceCard,
} from '@/components/attendance';
import { Card, EmptyState, ErrorState, Header, LoadingIndicator } from '@/components/ui';
import { Palette, Spacing } from '@/constants/theme';
import { type CheckInContext, type CheckInResult, checkInService, type CheckInSchool } from '@/services/checkInService';
import type { LocationEvidence } from '@/services/types';

type Step = 'overview' | 'location' | 'result';

/** Scout Masters and Guide Captains check in at their school. */
export default function AttendanceScreen() {
  const [context, setContext] = useState<CheckInContext | null>(null);
  const [loadError, setLoadError] = useState('');
  const [step, setStep] = useState<Step>('overview');
  const [school, setSchool] = useState<CheckInSchool | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [sendError, setSendError] = useState('');

  const load = useCallback(async () => {
    try {
      setContext(await checkInService.context());
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load your attendance.');
    }
  }, []);

  // Each time the tab is opened: the day may have changed.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const backToOverview = useCallback(() => {
    setStep('overview');
    setSchool(null);
    setResult(null);
    setSendError('');
    void load();
  }, [load]);

  // The Android back button returns to the overview, but not while sending.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'overview') return false;
      if (!sending) backToOverview();
      return true;
    });
    return () => sub.remove();
  }, [step, sending, backToOverview]);

  /** Always a new reading: after an error, the leader may have moved. */
  const readLocation = (at: CheckInSchool) => {
    setSchool(at);
    setStep('location');
  };

  const send = async (to: CheckInSchool, location: LocationEvidence | null) => {
    setResult(null);
    setSendError('');
    setSending(true);
    setStep('result');
    try {
      setResult(await checkInService.checkIn(to.id, location));
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Could not check in. Try again.');
    } finally {
      setSending(false);
    }
  };

  let content: React.ReactNode;
  if (step === 'location' && school) {
    content = (
      <LocationVerificationSheet
        place={school.place}
        record="check-in"
        placeWord="school"
        continueLabel="Check in now"
        startAtOnce
        onVerificationComplete={(location) => void send(school, location)}
        onCancel={backToOverview}
      />
    );
  } else if (step === 'result' && school) {
    content = (
      <CheckInResultCard
        schoolName={school.name}
        sending={sending}
        result={result}
        error={sendError}
        onRetry={() => readLocation(school)}
        onDone={backToOverview}
      />
    );
  } else if (context && context.schools.length > 0) {
    content = (
      <>
        {loadError ? <ErrorState message={loadError} onRetry={() => void load()} /> : null}
        {context.schools.map((s) => (
          <CheckInCard
            key={s.id}
            school={s}
            onCheckIn={() => readLocation(s)}
          />
        ))}
        <MyAttendanceCard mine={context.month} />
      </>
    );
  } else {
    content = (
      <Card>
        {loadError ? (
          <ErrorState message={loadError} onRetry={() => void load()} />
        ) : (
          <EmptyState
            title="Nothing to check in to"
            description="Scout Masters and Guide Captains check in here when they reach their school. Officials see leaders’ attendance on the web portal."
            icon={<MapPin size={36} color={Palette.slate400} />}
          />
        )}
      </Card>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Attendance"
        subtitle="Check in at your school"
        showBack={step !== 'overview' && !sending}
        onBackPress={backToOverview}
      />
      {!context && !loadError ? (
        <LoadingIndicator message="Loading your attendance…" style={styles.loader} />
      ) : (
        <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
          {content}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.white },
  loader: { flex: 1, justifyContent: 'center' },
  content: { flex: 1, backgroundColor: Palette.slate50 },
  scrollContent: { padding: Spacing.lg, paddingBottom: Spacing.xxxl },
});
