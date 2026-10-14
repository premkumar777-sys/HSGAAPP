import React, { useState } from 'react';
import {
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {
  Award,
  Bell,
  CheckCircle2,
  Info,
  Megaphone,
  Tent,
  UserCheck,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Card, CardBody } from '@/components/ui';

export const NotificationPreferencesCard: React.FC = () => {
  const [attendanceAlerts, setAttendanceAlerts] = useState(true);
  const [assessmentAlerts, setAssessmentAlerts] = useState(true);
  const [circularDirectives, setCircularDirectives] = useState(true);
  const [campDeadlines, setCampDeadlines] = useState(true);

  return (
    <Card style={styles.card}>
      <CardBody style={styles.cardBody}>
        {/* Toggle 1: Attendance */}
        <View style={styles.toggleRow}>
          <View style={styles.toggleInfo}>
            <View style={styles.titleRow}>
              <UserCheck size={16} color={Palette.navy800} />
              <Text style={styles.toggleTitle}>Troop Attendance & Parades</Text>
            </View>
            <Text style={styles.toggleDesc}>
              Reminders to complete and verify weekly troop parade muster rolls.
            </Text>
          </View>
          <Switch
            value={attendanceAlerts}
            onValueChange={setAttendanceAlerts}
            thumbColor={attendanceAlerts ? Palette.navy800 : Palette.slate300}
            trackColor={{ false: Palette.slate200, true: Palette.navy100 }}
            accessibilityLabel="Troop Attendance alerts toggle"
          />
        </View>

        {/* Toggle 2: Badge Assessment */}
        <View style={styles.toggleRow}>
          <View style={styles.toggleInfo}>
            <View style={styles.titleRow}>
              <Award size={16} color={Palette.amber700} />
              <Text style={styles.toggleTitle}>Badge Assessment Reviews</Text>
            </View>
            <Text style={styles.toggleDesc}>
              Testing board evidence submissions from patrol leaders.
            </Text>
          </View>
          <Switch
            value={assessmentAlerts}
            onValueChange={setAssessmentAlerts}
            thumbColor={assessmentAlerts ? Palette.navy800 : Palette.slate300}
            trackColor={{ false: Palette.slate200, true: Palette.navy100 }}
            accessibilityLabel="Badge Assessment reviews toggle"
          />
        </View>

        {/* Toggle 3: Circular Directives */}
        <View style={styles.toggleRow}>
          <View style={styles.toggleInfo}>
            <View style={styles.titleRow}>
              <Megaphone size={16} color={Palette.green700} />
              <Text style={styles.toggleTitle}>State Headquarters Circulars</Text>
            </View>
            <Text style={styles.toggleDesc}>
              Official gazetted circulars, constitutional directives, and protocols.
            </Text>
          </View>
          <Switch
            value={circularDirectives}
            onValueChange={setCircularDirectives}
            thumbColor={circularDirectives ? Palette.navy800 : Palette.slate300}
            trackColor={{ false: Palette.slate200, true: Palette.navy100 }}
            accessibilityLabel="State Headquarters Circulars toggle"
          />
        </View>

        {/* Toggle 4: Camp Deadlines */}
        <View style={[styles.toggleRow, styles.lastToggleRow]}>
          <View style={styles.toggleInfo}>
            <View style={styles.titleRow}>
              <Tent size={16} color={Palette.navy700} />
              <Text style={styles.toggleTitle}>Camporee & Expedition Deadlines</Text>
            </View>
            <Text style={styles.toggleDesc}>
              Unit contingent nomination deadlines and muster roll updates.
            </Text>
          </View>
          <Switch
            value={campDeadlines}
            onValueChange={setCampDeadlines}
            thumbColor={campDeadlines ? Palette.navy800 : Palette.slate300}
            trackColor={{ false: Palette.slate200, true: Palette.navy100 }}
            accessibilityLabel="Camporee Deadlines toggle"
          />
        </View>

        {/* Local Display Disclaimer */}
        <View style={styles.prefDisclaimer}>
          <Info size={13} color={Palette.slate500} style={styles.discIcon} />
          <Text style={styles.prefDisclaimerText}>
            Local Display Notice: These toggles filter in-app notice visibility. Server push notification dispatch (FCM) is managed by State Headquarters and will be configurable once backend push infrastructure is connected.
          </Text>
        </View>
      </CardBody>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  cardBody: {
    padding: Spacing.md,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
    gap: Spacing.md,
  },
  lastToggleRow: {
    borderBottomWidth: 0,
  },
  toggleInfo: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  toggleTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  toggleDesc: {
    fontSize: 11,
    color: Palette.slate600,
    lineHeight: 14,
  },
  prefDisclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  discIcon: {
    marginRight: 6,
    marginTop: 2,
  },
  prefDisclaimerText: {
    flex: 1,
    fontSize: 10,
    color: Palette.slate600,
    lineHeight: 13,
  },
});
