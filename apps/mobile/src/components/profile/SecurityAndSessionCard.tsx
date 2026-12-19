import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  FileText,
  Globe,
  Info,
  Lock,
  LogOut,
  MapPin,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react-native';
import * as Location from 'expo-location';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { AppConfig } from '@/constants/config';
import { Button, Card, CardBody, ListRow, StatusBadge } from '@/components/ui';

interface SecurityAndSessionCardProps {
  onOpenRoleSwitcher: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
}

export const SecurityAndSessionCard: React.FC<SecurityAndSessionCardProps> = ({
  onOpenRoleSwitcher,
  onLogout,
  isLoggingOut,
}) => {
  const [locationStatus, setLocationStatus] = useState<'checking' | 'granted' | 'denied' | 'undetermined'>('checking');

  // Read the current permission once on mount (no prompt is shown here).
  useEffect(() => {
    let active = true;
    Location.getForegroundPermissionsAsync()
      .then(({ status }) => {
        if (active) setLocationStatus(status === 'granted' ? 'granted' : 'denied');
      })
      .catch(() => {
        if (active) setLocationStatus('undetermined');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRequestLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      setLocationStatus(status === 'granted' ? 'granted' : 'denied');
      if (status === 'granted') {
        Alert.alert(
          'Location Access Enabled',
          'Foreground location permission granted. Geofence verification for Amberpet Campus parade marking is active.',
          [{ text: 'OK', style: 'default' }]
        );
      } else {
        Alert.alert(
          'Location Permission Required',
          'To verify parade check-ins within the authorized unit perimeter, please enable Location Access in your Android System Settings.',
          [{ text: 'OK', style: 'default' }]
        );
      }
    } catch {
      Alert.alert('Notice', 'Unable to verify location permissions.');
    }
  };

  const handleLogoutPress = () => {
    Alert.alert(
      'Sign Out Confirmation',
      'Are you sure you want to sign out of this device? Unsynced local drafts and active sessions will be preserved in offline storage.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: onLogout,
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      {/* Location & Attendance Permissions */}
      <Text style={styles.sectionTitle}>Permissions & Geofence Security</Text>
      <Card style={styles.card}>
        <CardBody style={styles.cardBodyPadding}>
          <View style={styles.permissionRow}>
            <View style={styles.permIconWrap}>
              <MapPin
                size={18}
                color={locationStatus === 'granted' ? Palette.green700 : Palette.slate600}
              />
            </View>

            <View style={styles.permTextWrap}>
              <View style={styles.permTitleRow}>
                <Text style={styles.permTitle}>Foreground Geofence Permission</Text>
                <StatusBadge
                  label={locationStatus === 'granted' ? 'Granted' : 'Action Required'}
                  variant={locationStatus === 'granted' ? 'success' : 'warning'}
                  size="sm"
                />
              </View>
              <Text style={styles.permDesc}>
                Used exclusively to verify unit check-in within the 150m Amberpet campus perimeter. Background location is strictly disabled per HSGA child safeguarding policy.
              </Text>
            </View>
          </View>

          {locationStatus !== 'granted' ? (
            <View style={styles.permActionRow}>
              <Button
                label="Request Foreground Location"
                onPress={handleRequestLocation}
                variant="outline"
                size="sm"
                leftIcon={<RefreshCw size={13} color={Palette.navy800} />}
              />
            </View>
          ) : null}
        </CardBody>
      </Card>

      {/* Privacy & Safeguarding Policy */}
      <Text style={styles.sectionTitle}>Safeguarding & Data Protection</Text>
      <Card style={styles.card}>
        <CardBody style={styles.cardBodyPadding}>
          <View style={styles.privacyRow}>
            <ShieldCheck size={18} color={Palette.navy800} style={styles.privacyIcon} />
            <View style={styles.privacyTextWrap}>
              <Text style={styles.privacyTitle}>State Branch Data Governance</Text>
              <Text style={styles.privacyDesc}>
                Member records, attendance logs, and proficiency badge submissions are governed by the HSGA Telangana Constitution. Personal records are strictly protected, never commercialized, and stored on encrypted Indian servers.
              </Text>
            </View>
          </View>
        </CardBody>
      </Card>

      {/* App Build & Release Specifications */}
      <Text style={styles.sectionTitle}>Application & Release Details</Text>
      <Card style={styles.card}>
        <CardBody style={styles.cardBodyList}>
          <ListRow
            title={`HSGA Mobile v${AppConfig.version} (Build ${AppConfig.buildNumber})`}
            subtitle={`Package: ${AppConfig.androidPackage}`}
            leading={<Info size={18} color={Palette.slate600} />}
          />
          <ListRow
            title="Direct APK Internal Distribution"
            subtitle="Internal release channel for Telangana State Branch leaders"
            leading={<FileText size={18} color={Palette.slate600} />}
          />
          <ListRow
            title="State IT Helpdesk & Support"
            subtitle="support@telangana.hsga.org.in"
            leading={<Globe size={18} color={Palette.slate600} />}
            isLast={true}
          />
        </CardBody>
      </Card>

      {/* Account Operations & Role Switcher */}
      <View style={styles.actionsContainer}>
        <Button
          label="Switch Operational Role"
          onPress={onOpenRoleSwitcher}
          variant="outline"
          size="md"
          leftIcon={<UserCheck size={18} color={Palette.navy800} />}
          style={styles.actionButton}
        />

        <Button
          label="Sign Out of Device"
          onPress={handleLogoutPress}
          variant="ghost"
          size="md"
          loading={isLoggingOut}
          leftIcon={<LogOut size={18} color={Palette.dangerText} />}
          style={styles.actionButton}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate500,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: Spacing.xs,
    marginTop: Spacing.sm,
  },
  card: {
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  cardBodyPadding: {
    padding: Spacing.md,
  },
  cardBodyList: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  permIconWrap: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.sm,
    backgroundColor: Palette.slate100,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  permTextWrap: {
    flex: 1,
  },
  permTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    flexWrap: 'wrap',
    gap: 4,
  },
  permTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  permDesc: {
    fontSize: 11,
    color: Palette.slate600,
    lineHeight: 15,
  },
  permActionRow: {
    marginTop: Spacing.md,
    alignItems: 'flex-start',
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  privacyIcon: {
    marginTop: 2,
  },
  privacyTextWrap: {
    flex: 1,
  },
  privacyTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginBottom: 2,
  },
  privacyDesc: {
    fontSize: 11,
    color: Palette.slate600,
    lineHeight: 15,
  },
  actionsContainer: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  actionButton: {
    width: '100%',
  },
});
