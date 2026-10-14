import React from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Clock,
  FileSignature,
  History,
  Shield,
  ShieldAlert,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody } from '@/components/ui';
import { AssessmentHistoryItem } from '@/services/types';

interface AssessmentHistoryTimelineProps {
  history: AssessmentHistoryItem[];
  assessorName?: string;
  assessorRole?: string;
}

export const AssessmentHistoryTimeline: React.FC<AssessmentHistoryTimelineProps> = ({
  history,
  assessorName = 'Dr. M. S. Rao',
  assessorRole = 'District Testing Commissioner',
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <History size={18} color={Palette.navy800} style={styles.titleIcon} />
          <Text style={styles.sectionTitle}>Audit Trail & Decision History</Text>
        </View>
        <Text style={styles.eventCount}>{history.length} events logged</Text>
      </View>

      {/* History Timeline Card */}
      <Card style={styles.card}>
        <CardBody style={styles.cardBody}>
          {history.map((event, idx) => (
            <View key={event.id} style={styles.timelineRow}>
              {/* Left Column: Timeline Line and Dot */}
              <View style={styles.indicatorCol}>
                <View style={styles.dot} />
                {idx !== history.length - 1 && <View style={styles.verticalLine} />}
              </View>

              {/* Right Column: Event Info */}
              <View style={styles.eventContent}>
                <Text style={styles.eventAction}>{event.action}</Text>
                <Text style={styles.eventActor}>
                  {event.actor} • <Text style={styles.eventRole}>{event.role}</Text>
                </Text>
                <View style={styles.timestampRow}>
                  <Clock size={11} color={Palette.slate400} style={styles.clockIcon} />
                  <Text style={styles.timestampText}>{event.timestamp}</Text>
                </View>

                {event.notes ? (
                  <View style={styles.eventNoteBox}>
                    <Text style={styles.eventNoteText}>{event.notes}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          ))}
        </CardBody>
      </Card>

      {/* Visual Signature Acknowledgement Boundary */}
      <Card style={styles.signatureCard}>
        <CardBody style={styles.signatureCardBody}>
          <View style={styles.sigHeaderRow}>
            <FileSignature size={18} color={Palette.navy800} style={styles.sigIcon} />
            <Text style={styles.sigTitle}>Visual Assessor Attestation</Text>
          </View>

          <View style={styles.sigBox}>
            <Text style={styles.sigText}>
              Attestation recorded by assigned testing officer:
            </Text>
            <Text style={styles.sigSignatory}>
              {assessorName}
            </Text>
            <Text style={styles.sigRole}>
              {assessorRole} • HSGA Telangana Testing Board
            </Text>
          </View>

          {/* Strict Technical Disclaimer Boundary */}
          <View style={styles.disclaimerBox}>
            <ShieldAlert size={14} color={Palette.slate500} style={styles.disclaimerIcon} />
            <Text style={styles.disclaimerText}>
              Prototype Boundary: This is a frontend visual acknowledgement only. Cryptographic signatures, trusted RFC 3161 timestamps, non-repudiation, and tamper-evident audit records require backend server implementation in Phase 2.
            </Text>
          </View>
        </CardBody>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  titleIcon: {
    marginRight: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  eventCount: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  card: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.md,
  },
  cardBody: {
    padding: Spacing.md,
  },
  timelineRow: {
    flexDirection: 'row',
    minHeight: 52,
  },
  indicatorCol: {
    width: 20,
    alignItems: 'center',
    marginRight: Spacing.sm,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.navy800,
    marginTop: 4,
  },
  verticalLine: {
    width: 2,
    flex: 1,
    backgroundColor: Palette.slate200,
    marginVertical: 4,
  },
  eventContent: {
    flex: 1,
    paddingBottom: Spacing.md,
  },
  eventAction: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
  },
  eventActor: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate700,
    marginTop: 1,
  },
  eventRole: {
    color: Palette.slate500,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  clockIcon: {
    marginRight: 4,
  },
  timestampText: {
    fontSize: 10,
    color: Palette.slate400,
  },
  eventNoteBox: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.xs,
    padding: Spacing.xs,
    marginTop: 4,
    borderLeftWidth: 2,
    borderLeftColor: Palette.slate300,
  },
  eventNoteText: {
    fontSize: 11,
    color: Palette.slate600,
    fontStyle: 'italic',
  },
  signatureCard: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  signatureCardBody: {
    padding: Spacing.md,
  },
  sigHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  sigIcon: {
    marginRight: Spacing.xs,
  },
  sigTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sigBox: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.sm,
    marginVertical: Spacing.xs,
  },
  sigText: {
    fontSize: 10,
    color: Palette.slate500,
    marginBottom: 2,
  },
  sigSignatory: {
    fontSize: Typography.fontSizes.sm,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    fontFamily: 'serif',
  },
  sigRole: {
    fontSize: 11,
    color: Palette.slate600,
    marginTop: 1,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.sm,
    padding: Spacing.xs,
    marginTop: Spacing.xs,
  },
  disclaimerIcon: {
    marginRight: 4,
    marginTop: 2,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 10,
    color: Palette.slate600,
    lineHeight: 14,
  },
});
