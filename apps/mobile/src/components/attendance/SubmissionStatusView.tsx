import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  RefreshCw,
  XCircle,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, CardBody } from '@/components/ui';
import { AttendanceSubmissionResult } from '@/services/types';

interface SubmissionStatusViewProps {
  status: 'submitting' | 'success' | 'failure';
  result?: AttendanceSubmissionResult | null;
  errorMessage?: string;
  onRetry: () => void;
  onDone: () => void;
  onEdit: () => void;
}

export const SubmissionStatusView: React.FC<SubmissionStatusViewProps> = ({
  status,
  result,
  errorMessage,
  onRetry,
  onDone,
  onEdit,
}) => {
  if (status === 'submitting') {
    return (
      <Card style={styles.card}>
        <CardBody style={styles.loadingBody}>
          <ActivityIndicator size="large" color={Palette.navy800} />
          <Text style={styles.loadingTitle}>Submitting attendance…</Text>
          <Text style={styles.loadingSubtitle}>Sending the roll and your location to HSGA.</Text>
        </CardBody>
      </Card>
    );
  }

  if (status === 'failure') {
    return (
      <Card style={styles.card}>
        <CardBody style={styles.statusBody}>
          <View style={styles.failureIconCircle}>
            <XCircle size={38} color={Palette.dangerText} />
          </View>

          <Text style={styles.statusTitle}>Attendance not submitted</Text>
          <Text style={styles.statusDescription}>
            {errorMessage ||
              'A network failure or database validation error prevented committing this attendance record.'}
          </Text>

          <View style={styles.failureDetailBox}>
            <AlertTriangle size={16} color={Palette.dangerText} style={styles.boxIcon} />
            <Text style={styles.failureDetailText}>
              Nothing was saved. You can try again with the same roll, or go back and change it.
            </Text>
          </View>

          <View style={styles.buttonStack}>
            <Button
              label="Retry Submission"
              onPress={onRetry}
              variant="primary"
              size="lg"
              leftIcon={<RefreshCw size={18} color={Palette.white} />}
              style={styles.fullWidthBtn}
            />
            <Button
              label="Back to Review"
              onPress={onEdit}
              variant="outline"
              size="md"
              style={styles.fullWidthBtn}
            />
          </View>
        </CardBody>
      </Card>
    );
  }

  // Refused by HSGA policy (block mode): nothing saved, the attempt is recorded.
  if (result?.blocked) {
    return (
      <Card style={styles.card}>
        <CardBody style={styles.statusBody}>
          <View style={styles.failureIconCircle}>
            <XCircle size={38} color={Palette.dangerText} />
          </View>
          <Text style={styles.statusTitle}>Roll not accepted</Text>
          <Text style={styles.statusDescription}>
            {result.geofenceResult === 'no_location'
              ? 'HSGA requires a location with the roll, and none was sent.'
              : `You were about ${Math.round(result.distanceMetres ?? 0)} m from the school; HSGA accepts rolls taken within ${result.radiusMetres} m.`}{' '}
            The attempt has been recorded for your School Coordinator.
          </Text>
          <View style={styles.buttonStack}>
            <Button
              label="Back to Attendance"
              onPress={onDone}
              variant="primary"
              size="lg"
              style={styles.fullWidthBtn}
            />
          </View>
        </CardBody>
      </Card>
    );
  }

  const locationText =
    result?.geofenceResult === 'inside'
      ? 'At the school'
      : result?.geofenceResult === 'outside'
        ? `Outside the school area (about ${Math.round(result.distanceMetres ?? 0)} m): flagged`
        : result?.geofenceResult === 'no_location'
          ? 'No location: flagged'
          : 'Recorded (school location not approved yet)';

  // SUCCESS state
  return (
    <Card style={styles.card}>
      <CardBody style={styles.statusBody}>
        <View style={styles.successIconCircle}>
          <CheckCircle2 size={42} color={Palette.green700} />
        </View>

        <Text style={styles.statusTitle}>Attendance Recorded</Text>
        <Text style={styles.statusDescription}>
          Today’s roll is saved. Corrections are made by your School Coordinator on the HSGA web portal.
        </Text>

        {result ? (
          <View style={styles.receiptBox}>
            <View style={styles.receiptHeader}>
              <FileCheck2 size={16} color={Palette.navy800} style={styles.receiptIcon} />
              <Text style={styles.receiptTitle}>Receipt</Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Reference:</Text>
              <Text style={styles.receiptVal}>{result.sessionId?.slice(0, 8).toUpperCase()}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Present:</Text>
              <Text style={[styles.receiptVal, styles.greenText]}>{result.presentCount}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Absent:</Text>
              <Text style={[styles.receiptVal, styles.redText]}>{result.absentCount}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>On leave:</Text>
              <Text style={styles.receiptVal}>{result.leaveCount}</Text>
            </View>
            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Your attendance:</Text>
              <Text
                style={[
                  styles.receiptVal,
                  result.geofenceResult === 'inside' ? styles.greenText : styles.redText,
                ]}>
                {locationText}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={styles.buttonStack}>
          <Button
            label="Done"
            onPress={onDone}
            variant="primary"
            size="lg"
            rightIcon={<ArrowRight size={18} color={Palette.white} />}
            style={styles.fullWidthBtn}
          />
        </View>
      </CardBody>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.xl,
  },
  loadingBody: {
    paddingVertical: Spacing.xxxl,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginTop: Spacing.lg,
    marginBottom: Spacing.xs,
  },
  loadingSubtitle: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    textAlign: 'center',
    lineHeight: 16,
    maxWidth: 290,
  },
  statusBody: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 68,
    height: 68,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.green50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  failureIconCircle: {
    width: 68,
    height: 68,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  statusTitle: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  statusDescription: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate600,
    textAlign: 'center',
    lineHeight: Typography.lineHeights.sm,
    marginBottom: Spacing.lg,
  },
  receiptBox: {
    width: '100%',
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate200,
    paddingBottom: Spacing.xs,
  },
  receiptIcon: {
    marginRight: Spacing.xs,
  },
  receiptTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  receiptKey: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  receiptVal: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate800,
  },
  greenText: {
    color: Palette.green700,
  },
  redText: {
    color: Palette.dangerText,
  },
  failureDetailBox: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: Palette.dangerBg,
    borderColor: Palette.dangerBorder,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  boxIcon: {
    marginRight: Spacing.sm,
    marginTop: 2,
  },
  failureDetailText: {
    flex: 1,
    fontSize: 11,
    color: Palette.dangerText,
    lineHeight: 15,
  },
  buttonStack: {
    width: '100%',
    gap: Spacing.sm,
  },
  fullWidthBtn: {
    width: '100%',
  },
});
