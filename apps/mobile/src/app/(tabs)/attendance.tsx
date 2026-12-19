import React, { useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Info, RotateCcw } from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Header, LoadingIndicator } from '@/components/ui';
import {
  AttendanceOverviewCard,
  LocationVerificationSheet,
  ReviewConfirmModal,
  ScoutRosterMarkingView,
  SubmissionStatusView,
} from '@/components/attendance';
import {
  AttendanceSession,
  AttendanceSubmissionResult,
  GeofenceValidationResult,
  LocationEvidence,
  ScoutAttendanceItem,
  UserProfile,
} from '@/services/types';
import { attendanceService } from '@/services/attendanceService';
import { userService } from '@/services/userService';

type AttendanceStep =
  | 'overview'
  | 'location'
  | 'roster'
  | 'submitting'
  | 'success'
  | 'failure';

export default function AttendanceScreen() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<AttendanceStep>('overview');

  // Loaded session and user
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  // Flow State
  const [evidence, setEvidence] = useState<LocationEvidence | null>(null);
  const [validation, setValidation] = useState<GeofenceValidationResult | null>(null);
  const [roster, setRoster] = useState<ScoutAttendanceItem[]>([]);
  const [isReviewModalVisible, setIsReviewModalVisible] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<AttendanceSubmissionResult | null>(null);
  const [submissionError, setSubmissionError] = useState('');

  const loadInitialData = useCallback(async () => {
    try {
      const [sessionData, userData] = await Promise.all([
        attendanceService.getTodaySession(),
        userService.getCurrentUser(),
      ]);
      setSession(sessionData);
      setUser(userData);

      // Pre-load session roster
      const rosterData = await attendanceService.getSessionRoster(sessionData.id);
      setRoster(rosterData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Handle Android hardware back navigation across marking workflow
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

  // Handler: Location verification finished
  const handleLocationVerified = (
    locEvidence: LocationEvidence,
    geofenceValidation: GeofenceValidationResult
  ) => {
    setEvidence(locEvidence);
    setValidation(geofenceValidation);
    setStep('roster');
  };

  // Handler: Review & Confirm submission
  const handleSubmitAttendance = async (simulateFailure: boolean) => {
    if (!session || !user || !evidence) return;

    setIsReviewModalVisible(false);
    setStep('submitting');
    setSubmissionError('');

    try {
      if (simulateFailure) {
        await new Promise((r) => setTimeout(r, 900));
        throw new Error('Simulated network timeout during transaction commit. Tap Retry to test error recovery.');
      }

      const result = await attendanceService.submitAttendance({
        sessionId: session.id,
        sessionDate: session.date,
        unitId: user.unitName,
        submittedByLeaderId: user.id,
        submittedByLeaderName: user.fullName,
        locationEvidence: evidence,
        roster: roster.map((r) => ({
          studentId: r.studentId,
          status: r.status,
          remarks: r.remarks,
        })),
        isMockPayload: true,
      });

      setSubmissionResult(result);
      setSession((prev) => (prev ? { ...prev, status: 'marked', presentCount: result.presentCount, absentCount: result.absentCount } : null));
      setStep('success');
    } catch (err: unknown) {
      setSubmissionError(err instanceof Error ? err.message : 'Submission failed.');
      setStep('failure');
    }
  };

  const handleResetTestSession = async () => {
    await attendanceService.resetSessionForTesting();
    await loadInitialData();
    setStep('overview');
    setEvidence(null);
    setValidation(null);
  };

  if (loading || !session || !user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Header title="Attendance & Geofencing" subtitle="HSGA Field Operations" />
        <LoadingIndicator message="Loading session parameters..." style={styles.loader} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Field Attendance"
        subtitle={user.unitName}
        showBack={step !== 'overview'}
        onBackPress={() => {
          if (step === 'roster') setStep('location');
          else if (step === 'location') setStep('overview');
          else if (step === 'failure') setStep('roster');
          else router.replace('/(tabs)');
        }}
      />

      <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
        {/* Explicit Mock Data Badge */}
        <View style={styles.mockTagRow}>
          <View style={styles.mockBadge}>
            <Info size={13} color={Palette.navy800} style={styles.mockBadgeIcon} />
            <Text style={styles.mockBadgeText}>
              Frontend Prototype Mode: Isolated in typed service layer. Location is tested client-side.
            </Text>
          </View>
        </View>

        {/* STEP 1: Overview */}
        {step === 'overview' ? (
          <AttendanceOverviewCard
            session={session}
            onInitiateCheckIn={() => setStep('location')}
            onResetSession={handleResetTestSession}
          />
        ) : null}

        {/* STEP 2: Location Verification */}
        {step === 'location' ? (
          <LocationVerificationSheet
            session={session}
            onVerificationComplete={handleLocationVerified}
            onCancel={() => setStep('overview')}
          />
        ) : null}

        {/* STEP 3: Scout Roll Marking */}
        {step === 'roster' ? (
          <ScoutRosterMarkingView
            roster={roster}
            onRosterChange={setRoster}
            onProceedToReview={() => setIsReviewModalVisible(true)}
            onBackToLocation={() => setStep('location')}
          />
        ) : null}

        {/* STEP 4, 5, 6: Submitting, Success, or Failure */}
        {step === 'submitting' || step === 'success' || step === 'failure' ? (
          <SubmissionStatusView
            status={step}
            result={submissionResult}
            errorMessage={submissionError}
            onRetry={() => handleSubmitAttendance(false)}
            onDone={() => {
              setStep('overview');
              router.replace('/(tabs)');
            }}
            onEdit={() => {
              setStep('roster');
              setIsReviewModalVisible(true);
            }}
          />
        ) : null}

        {/* Review & Confirm Modal */}
        {evidence && validation ? (
          <ReviewConfirmModal
            visible={isReviewModalVisible}
            session={session}
            evidence={evidence}
            validation={validation}
            roster={roster}
            submittingLeaderName={user.fullName}
            onSubmit={handleSubmitAttendance}
            onBack={() => setIsReviewModalVisible(false)}
          />
        ) : null}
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
  mockTagRow: {
    marginBottom: Spacing.md,
  },
  mockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.navy50,
    borderWidth: 1,
    borderColor: Palette.navy100,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  mockBadgeIcon: {
    marginRight: Spacing.sm,
  },
  mockBadgeText: {
    flex: 1,
    fontSize: Typography.fontSizes.xs,
    color: Palette.navy800,
    lineHeight: 16,
  },
});
