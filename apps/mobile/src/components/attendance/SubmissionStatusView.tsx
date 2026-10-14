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
          <Text style={styles.loadingTitle}>Transmitting Attendance Evidence</Text>
          <Text style={styles.loadingSubtitle}>
            Enforcing atomic transaction, verifying campus perimeter, and logging audit metadata...
          </Text>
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

          <Text style={styles.statusTitle}>Attendance Submission Failed</Text>
          <Text style={styles.statusDescription}>
            {errorMessage ||
              'A network failure or database validation error prevented committing this attendance record.'}
          </Text>

          <View style={styles.failureDetailBox}>
            <AlertTriangle size={16} color={Palette.dangerText} style={styles.boxIcon} />
            <Text style={styles.failureDetailText}>
              Audit Rule: No partial records were created. You can retry with the same location fix or modify the roster.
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
              label="Back to Review Sheet"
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

  // SUCCESS state
  return (
    <Card style={styles.card}>
      <CardBody style={styles.statusBody}>
        <View style={styles.successIconCircle}>
          <CheckCircle2 size={42} color={Palette.green700} />
        </View>

        <Text style={styles.statusTitle}>Attendance Recorded</Text>
        <Text style={styles.statusDescription}>
          The session roll has been validated against the school geofence and signed with your Scout Master credentials.
        </Text>

        {/* Evidence Receipt Box */}
        {result ? (
          <View style={styles.receiptBox}>
            <View style={styles.receiptHeader}>
              <FileCheck2 size={16} color={Palette.navy800} style={styles.receiptIcon} />
              <Text style={styles.receiptTitle}>Official Submission Receipt</Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Transaction Ref:</Text>
              <Text style={styles.receiptVal}>{result.submissionId}</Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Total Present:</Text>
              <Text style={[styles.receiptVal, styles.greenText]}>
                {result.presentCount} Scouts
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Total Absent:</Text>
              <Text style={[styles.receiptVal, styles.redText]}>
                {result.absentCount} Scouts
              </Text>
            </View>

            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>Geofence Verified:</Text>
              <Text style={[styles.receiptVal, styles.greenText]}>
                Confirmed within Perimeter
              </Text>
            </View>
          </View>
        ) : null}

        {/* Explicit Mock Disclosure Banner */}
        <View style={styles.mockNoticeBox}>
          <Text style={styles.mockNoticeText}>
            Prototype Validation Complete: This mock record is isolated in the frontend memory service layer. Full PostgreSQL persistence will connect in Phase 3.
          </Text>
        </View>

        <View style={styles.buttonStack}>
          <Button
            label="Return to Operations Home"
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
  mockNoticeBox: {
    width: '100%',
    backgroundColor: Palette.navy50,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  mockNoticeText: {
    fontSize: 11,
    color: Palette.slate600,
    lineHeight: 15,
    textAlign: 'center',
  },
  buttonStack: {
    width: '100%',
    gap: Spacing.sm,
  },
  fullWidthBtn: {
    width: '100%',
  },
});
