import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRight,
  CreditCard,
  Shield,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { Card, CardBody, StatusBadge } from '@/components/ui';
import { UserProfile } from '@/services/types';

interface ProfileHeaderCardProps {
  user: UserProfile;
}

export const ProfileHeaderCard: React.FC<ProfileHeaderCardProps> = ({ user }) => {
  const router = useRouter();

  const initials = user.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');

  return (
    <Card style={styles.card}>
      <CardBody style={styles.cardBody}>
        {/* Upper Avatar & Info Row */}
        <View style={styles.topRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials || 'HS'}</Text>
          </View>

          <View style={styles.infoCol}>
            <Text style={styles.name}>{user.fullName}</Text>
            {user.memberId ? (
              <View style={styles.memberIdBadge}>
                <Text style={styles.memberIdLabel}>ID: </Text>
                <Text style={styles.memberIdText}>{user.memberId}</Text>
              </View>
            ) : null}

            <View style={styles.badgeWrap}>
              <StatusBadge
                label={user.roleDisplay}
                variant="success"
                size="sm"
              />
              <StatusBadge
                label={
                  user.membershipStatus === 'active'
                    ? 'Active Member'
                    : user.membershipStatus === 'inactive'
                      ? 'Inactive'
                      : 'Pending HQ'
                }
                variant={user.membershipStatus === 'active' ? 'success' : 'warning'}
                size="sm"
              />
            </View>
          </View>
        </View>

        {/* Rank / Honor Strip */}
        {user.rankBadge ? (
          <View style={styles.rankStrip}>
            <Shield size={14} color={Palette.amber700} style={styles.rankIcon} />
            <Text style={styles.rankLabel}>Verified Qualification: </Text>
            <Text style={styles.rankValue}>{user.rankBadge}</Text>
          </View>
        ) : null}

        {/* Digital ID & Warrant Shortcut */}
        <Pressable
          style={styles.digitalIdBanner}
          onPress={() => router.push('/certificates')}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Open Digital Scout ID and Warrant Card"
        >
          <View style={styles.idBannerIconWrap}>
            <CreditCard size={16} color={Palette.navy800} />
          </View>
          <View style={styles.idBannerTextWrap}>
            <Text style={styles.idBannerTitle}>Digital ID & Warrant Credential</Text>
            <Text style={styles.idBannerSub}>
              View tamper-evident QR verification card & warrant
            </Text>
          </View>
          <ArrowRight size={15} color={Palette.navy800} />
        </Pressable>
      </CardBody>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
    borderWidth: 1,
    borderRadius: BorderRadius.xl,
    marginBottom: Spacing.md,
  },
  cardBody: {
    padding: Spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.navy800,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.amber600,
  },
  avatarText: {
    color: Palette.white,
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
  },
  infoCol: {
    flex: 1,
  },
  name: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy900,
    lineHeight: Typography.lineHeights.lg,
  },
  memberIdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.slate100,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
    alignSelf: 'flex-start',
    marginTop: 3,
    marginBottom: 6,
  },
  memberIdLabel: {
    fontSize: 10,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
  },
  memberIdText: {
    fontSize: 11,
    color: Palette.navy800,
    fontWeight: Typography.fontWeights.bold,
    fontFamily: 'System',
  },
  badgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flexWrap: 'wrap',
  },
  rankStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.amber50,
    borderWidth: 1,
    borderColor: Palette.amber100,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    marginTop: Spacing.md,
  },
  rankIcon: {
    marginRight: 6,
  },
  rankLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.amber700,
    fontWeight: Typography.fontWeights.medium,
  },
  rankValue: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.amber700,
    fontWeight: Typography.fontWeights.bold,
    flex: 1,
  },
  digitalIdBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.navy50,
    borderWidth: 1,
    borderColor: Palette.navy100,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.md,
    minHeight: TouchTarget.minHeight,
    gap: Spacing.sm,
  },
  idBannerIconWrap: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.sm,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idBannerTextWrap: {
    flex: 1,
  },
  idBannerTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy900,
  },
  idBannerSub: {
    fontSize: 10,
    color: Palette.slate600,
    marginTop: 1,
  },
});
