import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  QrCode,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Button, StatusBadge } from '@/components/ui';
import { VerificationStatus } from '@/services/types';

interface QrVerificationCardProps {
  token: string;
  verificationUrl: string;
  status: VerificationStatus;
  entityTitle: string;
  entityNumber: string;
}

export const QrVerificationCard: React.FC<QrVerificationCardProps> = ({
  token,
  verificationUrl,
  status,
  entityTitle,
  entityNumber,
}) => {
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedTime, setVerifiedTime] = useState<string | null>(null);

  const getStatusVariant = (s: VerificationStatus) => {
    switch (s) {
      case 'verified':
        return 'success';
      case 'pending_verification':
        return 'warning';
      case 'demo_preview':
        return 'info';
      case 'unavailable':
      default:
        return 'neutral';
    }
  };

  const getStatusLabel = (s: VerificationStatus) => {
    switch (s) {
      case 'verified':
        return 'Simulated Verified (Prototype)';
      case 'pending_verification':
        return 'Verification Pending (Prototype)';
      case 'demo_preview':
        return 'Demo Preview Token';
      case 'unavailable':
      default:
        return 'Unavailable';
    }
  };

  const handleTestVerify = () => {
    setIsVerifying(true);
    setTimeout(() => {
      setIsVerifying(false);
      setVerifiedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      Alert.alert(
        'Simulated QR Verification (Prototype)',
        `Document / ID: ${entityTitle}\nReference: ${entityNumber}\nToken: ${token}\n\nLedger Result: Authentic Record (Simulated Prototype Match).\n\nNotice: In production, tamper-evident verification validates the cryptographic digest against the State Headquarters registry without exposing private records.`,
        [{ text: 'Dismiss', style: 'default' }]
      );
    }, 400);
  };

  return (
    <View style={styles.container}>
      {/* Header status bar */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <ShieldCheck size={16} color={Palette.green700} />
          <Text style={styles.headerTitle}>Tamper-Evident QR Verification</Text>
        </View>
        <StatusBadge
          label={getStatusLabel(status)}
          variant={getStatusVariant(status)}
          size="sm"
        />
      </View>

      {/* Stylized QR Preview Container */}
      <View style={styles.qrContainer}>
        <View style={styles.qrBox}>
          {/* Stylized QR icon representation - does NOT draw fake pattern */}
          <View style={styles.qrIconWrapper}>
            <QrCode size={56} color={Palette.navy800} />
          </View>
          <View style={styles.qrPill}>
            <Lock size={10} color={Palette.slate600} />
            <Text style={styles.qrPillText}>Prototype Digest</Text>
          </View>
        </View>

        <View style={styles.qrDetails}>
          <Text style={styles.tokenLabel}>Simulated Verification Token</Text>
          <Text style={styles.tokenText} numberOfLines={2} ellipsizeMode="middle">
            {token}
          </Text>

          <Text style={styles.urlLabel}>Verification Portal</Text>
          <Text style={styles.urlText} numberOfLines={1}>
            {verificationUrl}
          </Text>

          {verifiedTime ? (
            <View style={styles.verifiedRow}>
              <CheckCircle2 size={12} color={Palette.green700} />
              <Text style={styles.verifiedTimeText}>Verified at {verifiedTime}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Verify Action Button */}
      <View style={styles.actionRow}>
        <Button
          label="Test Simulated QR Verification"
          onPress={handleTestVerify}
          variant="outline"
          size="sm"
          loading={isVerifying}
          leftIcon={<Shield size={14} color={Palette.navy800} />}
        />
      </View>

      {/* Privacy & Prototype Disclaimer */}
      <View style={styles.privacyBox}>
        <ShieldAlert size={14} color={Palette.amber700} style={styles.privacyIcon} />
        <Text style={styles.privacyText}>
          Privacy & Verification Notice: In this mobile prototype, QR verification is a simulated demonstration preview. Official verification uses public cryptographic hashes and will be confirmed by the State Headquarters ledger without transmitting sensitive student or guardian records.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: Palette.white,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.md,
    marginVertical: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
    marginBottom: Spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  headerTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  qrContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.slate50,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  qrBox: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 90,
  },
  qrIconWrapper: {
    width: 76,
    height: 76,
    backgroundColor: Palette.white,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderColor: Palette.slate300,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  qrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.slate200,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
  },
  qrPillText: {
    fontSize: 8,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  qrDetails: {
    flex: 1,
    justifyContent: 'center',
  },
  tokenLabel: {
    fontSize: 10,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  tokenText: {
    fontSize: Typography.fontSizes.xs,
    fontFamily: 'System',
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginTop: 2,
    marginBottom: Spacing.xs,
  },
  urlLabel: {
    fontSize: 10,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  urlText: {
    fontSize: 11,
    color: Palette.green700,
    fontFamily: 'System',
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  verifiedTimeText: {
    fontSize: 10,
    color: Palette.green700,
    fontWeight: Typography.fontWeights.medium,
  },
  actionRow: {
    marginTop: Spacing.md,
    alignItems: 'flex-start',
  },
  privacyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.amber50,
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.amber100,
  },
  privacyIcon: {
    marginRight: Spacing.xs,
    marginTop: 2,
  },
  privacyText: {
    flex: 1,
    fontSize: 10,
    color: Palette.amber700,
    lineHeight: 14,
  },
});
