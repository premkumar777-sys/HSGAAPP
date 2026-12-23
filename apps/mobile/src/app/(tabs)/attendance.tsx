import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { CalendarX } from 'lucide-react-native';

import { useAuth } from '@/auth/AuthContext';
import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, EmptyState, ErrorState, Header, LoadingIndicator } from '@/components/ui';
import {
  AttendanceOverviewCard,
  LocationVerificationSheet,
  MyAttendanceCard,
  ReviewConfirmModal,
  ScoutRosterMarkingView,
  SubmissionStatusView,
} from '@/components/attendance';
import {
  AttendanceSession,
  AttendanceSubmissionResult,
  GeofenceValidationResult,
  LocationEvidence,
  MyAttendance,
  ScoutAttendanceItem,
} from '@/services/types';
import { AttendanceUnit, attendanceService } from '@/services/attendanceService';

type AttendanceStep = 'overview' | 'location' | 'roster' | 'submitting' | 'success' | 'failure';

export default function AttendanceScreen() {
  const router = useRouter();
  const { session: auth } = useAuth();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState<AttendanceStep>('overview');

  const [units, setUnits] = useState<AttendanceUnit[]>([]);
  const [unitId, setUnitId] = useState<string | null>(null);
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [mine, setMine] = useState<MyAttendance | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Marking flow
  const [evidence, setEvidence] = useState<LocationEvidence | null>(null);
  const [validation, setValidation] = useState<GeofenceValidationResult | null>(null);
  const [roster, setRoster] = useState<ScoutAttendanceItem[]>([]);
  const [isReviewModalVisible, setIsReviewModalVisible] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<AttendanceSubmissionResult | null>(null);
  const [submissionError, setSubmissionError] = useState('');

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // Reload when the tab is opened again, unless a roll is being marked.
  useFocusEffect(
    useCallback(() => {
      if (step === 'overview') reload();
    }, [step, reload]),
  );

  // Load units, today's session and the roll. Results from a stale run are ignored.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const myUnits = await attendanceService.getMyUnits();
        const chosen = unitId && myUnits.some((u) => u.id === unitId) ? unitId : (myUnits[0]?.id ?? null);
        const todaySession = chosen ? await attendanceService.getTodaySession(chosen) : null;
        const todayRoster = todaySession ? await attendanceService.getSessionRoster(todaySession.unitId) : [];
        if (!active) return;
        setUnits(myUnits);
        setUnitId(chosen);
        setSession(todaySession);
        setRoster(todayRoster);
        setLoadError(null);
      } catch (err: unknown) {
        if (active) setLoadError(err instanceof Error ? err.message : 'Unable to load attendance.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [unitId, reloadKey]);

  // The leader's own attendance is extra: if it cannot load, the roll still works.
  const userId = auth?.user.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    attendanceService.getMyAttendance(userId).then(
      (m) => active && setMine(m),
      () => active && setMine(null),
    );
    return () => {
      active = false;
    };
  }, [userId, reloadKey]);

  const resetFlow = useCallback(() => {
    setStep('overview');
    setEvidence(null);
    setValidation(null);
    setSubmissionResult(null);
    setSubmissionError('');
    setIsReviewModalVisible(false);
  }, []);

  // Android back button walks back through the marking steps.
  useEffect(() => {
    const onBackPress = () => {
      if (isReviewModalVisible) {
        setIsReviewModalVisible(false);
        return true;
      }
      if (step === 'roster') {
        setStep('location');
        return true;
      }
      if (step === 'location') {
        setStep('overview');
        return true;
      }
      if (step === 'failure') {
        setStep('roster');
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [isReviewModalVisible, step]);

  const handleLocationVerified = (
    locEvidence: LocationEvidence | null,
    geofenceValidation: GeofenceValidationResult | null,
  ) => {
    setEvidence(locEvidence);
    setValidation(geofenceValidation);
    setStep('roster');
  };

  const handleSubmitAttendance = async () => {
    if (!session) return;
    setIsReviewModalVisible(false);
    setStep('submitting');
    setSubmissionError('');
    try {
      const result = await attendanceService.submitAttendance({
        unitId: session.unitId,
        sessionDate: session.date,
        title: session.title,
        locationEvidence: evidence,
        roster: roster.map((r) => ({ studentId: r.studentId, status: r.status })),
      });
      setSubmissionResult(result);
      setStep('success');
    } catch (err: unknown) {
      setSubmissionError(err instanceof Error ? err.message : 'Submission failed.');
      setStep('failure');
    }
  };

  const handleDone = () => {
    resetFlow();
    setLoading(true);
    reload();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Header title="Attendance" subtitle="Today’s roll" />
        <LoadingIndicator message="Loading today’s attendance..." style={styles.loader} />
      </SafeAreaView>
    );
  }

  if (loadError || !session) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Header title="Attendance" subtitle="Today’s roll" />
        <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
          <Card>
            {loadError ? (
              <ErrorState
                message={loadError}
                onRetry={() => {
                  setLoading(true);
                  reload();
                }}
              />
            ) : (
              <EmptyState
                title="No roll to take"
                description="Attendance is taken by Scout Masters, Guide Captains and School Coordinators for their units."
                icon={<CalendarX size={36} color={Palette.slate400} />}
              />
            )}
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Attendance"
        subtitle={session.unitName}
        showBack={step !== 'overview'}
        onBackPress={() => {
          if (step === 'roster') setStep('location');
          else if (step === 'location') setStep('overview');
          else if (step === 'failure') setStep('roster');
          else router.replace('/(tabs)');
        }}
      />

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        {/* Unit choice: School Coordinators take the roll for several units */}
        {step === 'overview' && units.length > 1 ? (
          <View style={styles.unitRow}>
            {units.map((u) => (
              <Pressable
                key={u.id}
                onPress={() => {
                  if (u.id === unitId) return;
                  setLoading(true);
                  setUnitId(u.id);
                }}
                accessible={true}
                accessibilityRole="button"
                accessibilityState={{ selected: u.id === unitId }}
                accessibilityLabel={`Take attendance for ${u.name}`}
                style={[styles.unitChip, u.id === unitId && styles.unitChipActive]}>
                <Text style={[styles.unitChipText, u.id === unitId && styles.unitChipTextActive]}>{u.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {step === 'overview' ? (
          <AttendanceOverviewCard session={session} onInitiateCheckIn={() => setStep('location')} />
        ) : null}

        {step === 'overview' && mine ? <MyAttendanceCard mine={mine} /> : null}

        {step === 'location' ? (
          <LocationVerificationSheet
            session={session}
            onVerificationComplete={handleLocationVerified}
            onCancel={() => setStep('overview')}
          />
        ) : null}

        {step === 'roster' ? (
          <ScoutRosterMarkingView
            roster={roster}
            onRosterChange={setRoster}
            onProceedToReview={() => setIsReviewModalVisible(true)}
            onBackToLocation={() => setStep('location')}
          />
        ) : null}

        {step === 'submitting' || step === 'success' || step === 'failure' ? (
          <SubmissionStatusView
            status={step}
            result={submissionResult}
            errorMessage={submissionError}
            onRetry={() => void handleSubmitAttendance()}
            onDone={handleDone}
            onEdit={() => {
              setStep('roster');
              setIsReviewModalVisible(true);
            }}
          />
        ) : null}

        <ReviewConfirmModal
          visible={isReviewModalVisible}
          session={session}
          evidence={evidence}
          validation={validation}
          roster={roster}
          submittingLeaderName={auth?.user.fullName ?? ''}
          onSubmit={() => void handleSubmitAttendance()}
          onBack={() => setIsReviewModalVisible(false)}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.white,
  },
  loader: {
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  unitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  unitChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.slate300,
    backgroundColor: Palette.white,
    minHeight: 36,
    justifyContent: 'center',
  },
  unitChipActive: {
    backgroundColor: Palette.navy800,
    borderColor: Palette.navy800,
  },
  unitChipText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate700,
  },
  unitChipTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.semibold,
  },
});
