import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertCircle,
  Building,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Droplet,
  FileCheck2,
  MapPin,
  Phone,
  QrCode,
  RotateCcw,
  Share2,
  Shield,
  ShieldAlert,
  User,
  Users,
} from 'lucide-react-native';

import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { BrandLogo, Button, Card, CardBody, CardFooter, StatusBadge } from '@/components/ui';
import { DigitalIdentityCard } from '@/services/types';
import { QrVerificationCard } from './QrVerificationCard';

interface DigitalIdCardViewProps {
  card: DigitalIdentityCard;
  onChangeIdentity?: () => void;
}

type CardSide = 'front' | 'back';

export const DigitalIdCardView: React.FC<DigitalIdCardViewProps> = ({
  card,
  onChangeIdentity,
}) => {
  const [activeSide, setActiveSide] = useState<CardSide>('front');
  const [showFullDetails, setShowFullDetails] = useState(false);

  const isLeader = card.classification === 'Scout Master' || card.classification === 'Guide Captain' || card.classification === 'Commissioner';
  const isGuide = card.classification === 'Guide' || card.classification === 'Ranger';

  // Section-tailored theme accents
  const cardPrimaryColor = isLeader ? Palette.navy800 : isGuide ? Palette.navy700 : Palette.green800;
  const cardAccentColor = isLeader ? Palette.amber700 : isGuide ? Palette.navy600 : Palette.green700;

  const handleShareId = async () => {
    try {
      await Share.share({
        title: `HSGA Digital ID Reference - ${card.fullName}`,
        message: `Hindustan Scouts & Guides Association (Telangana State Branch)\nDigital ID Reference: ${card.memberId}\nName: ${card.fullName}\nRank/Stage: ${card.currentRankDisplay}\nUnit: ${card.unitName}\nVerification: ${card.verificationUrl}\n(Note: Non-confidential public credential record)`,
      });
    } catch {
      // Handled silently
    }
  };

  const initials = card.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <View style={styles.wrapper}>
      {/* View Switcher Segmented Control */}
      <View style={styles.switcherContainer}>
        <View style={styles.segmentRow}>
          <Pressable
            style={[
              styles.segmentBtn,
              activeSide === 'front' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveSide('front')}
            accessible={true}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSide === 'front' }}
            accessibilityLabel="Show Front ID Card"
          >
            <CreditCard
              size={15}
              color={activeSide === 'front' ? Palette.white : Palette.slate600}
            />
            <Text
              style={[
                styles.segmentText,
                activeSide === 'front' && styles.segmentTextActive,
              ]}
            >
              Front ID Card
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.segmentBtn,
              activeSide === 'back' && styles.segmentBtnActive,
            ]}
            onPress={() => setActiveSide('back')}
            accessible={true}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSide === 'back' }}
            accessibilityLabel="Show Back and QR Verification"
          >
            <QrCode
              size={15}
              color={activeSide === 'back' ? Palette.white : Palette.slate600}
            />
            <Text
              style={[
                styles.segmentText,
                activeSide === 'back' && styles.segmentTextActive,
              ]}
            >
              Back & QR Verification
            </Text>
          </Pressable>
        </View>

        {onChangeIdentity ? (
          <Pressable
            style={styles.changeIdentityBtn}
            onPress={onChangeIdentity}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Switch member identity"
          >
            <Users size={14} color={Palette.slate700} />
            <Text style={styles.changeIdentityText}>Switch Member</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Incomplete Profile Warning (if applicable) */}
      {card.isIncompleteProfile ? (
        <View style={styles.incompleteBanner}>
          <ShieldAlert size={18} color={Palette.amber700} style={styles.incompleteIcon} />
          <View style={styles.incompleteTextWrap}>
            <Text style={styles.incompleteTitle}>Incomplete / Unverified Profile</Text>
            <Text style={styles.incompleteDesc}>
              This digital identity record is pending official hard-copy verification from the State Headquarters. Membership ID and rank stages remain unconfirmed.
            </Text>
          </View>
        </View>
      ) : null}

      {/* PHYSICAL-STYLE DIGITAL ID CARD SURFACE */}
      <View style={[styles.idCardSurface, { borderColor: cardPrimaryColor }]}>
        {/* Header Ribbon */}
        <View style={[styles.cardHeader, { backgroundColor: cardPrimaryColor }]}>
          <View style={styles.headerEmblemWrap}>
            <BrandLogo size={32} variant="telangana" />
          </View>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.orgMainTitle}>
              HINDUSTAN SCOUTS & GUIDES ASSOCIATION
            </Text>
            <Text style={styles.orgSubTitle}>
              TELANGANA STATE BRANCH • OFFICIAL DIGITAL IDENTITY
            </Text>
          </View>
        </View>

        {/* Decorative Gold Stripe */}
        <View style={styles.goldDivider} />

        {/* -------------------- FRONT SIDE -------------------- */}
        {activeSide === 'front' ? (
          <View style={styles.cardBody}>
            {/* Upper profile row: Avatar + Core Info */}
            <View style={styles.profileRow}>
              {/* Avatar Frame */}
              <View style={[styles.avatarFrame, { borderColor: cardAccentColor }]}>
                {card.avatarUrl ? (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.initialsText}>{initials}</Text>
                  </View>
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.initialsText}>{initials || 'HS'}</Text>
                  </View>
                )}
                <View style={[styles.classificationTag, { backgroundColor: cardAccentColor }]}>
                  <Text style={styles.classificationTagText}>{card.classification}</Text>
                </View>
              </View>

              {/* Name and Member ID */}
              <View style={styles.profileTextWrap}>
                <Text style={styles.memberName} numberOfLines={2}>
                  {card.fullName}
                </Text>
                <View style={styles.memberIdBadge}>
                  <Text style={styles.memberIdLabel}>ID: </Text>
                  <Text style={styles.memberIdText}>{card.memberId}</Text>
                </View>

                {/* Role / Stage */}
                <View style={styles.stageRow}>
                  <FileCheck2 size={13} color={cardAccentColor} />
                  <Text style={styles.stageText}>{card.currentRankDisplay}</Text>
                </View>
              </View>
            </View>

            {/* Institutional Information */}
            <View style={styles.metaSection}>
              <View style={styles.metaRow}>
                <Building size={13} color={Palette.slate500} style={styles.metaIcon} />
                <Text style={styles.metaLabel}>Unit / Troop:</Text>
                <Text style={styles.metaValue} numberOfLines={1}>
                  {card.unitName}
                </Text>
              </View>

              <View style={styles.metaRow}>
                <Building size={13} color={Palette.slate500} style={styles.metaIcon} />
                <Text style={styles.metaLabel}>Institution:</Text>
                <Text style={styles.metaValue} numberOfLines={1}>
                  {card.schoolName}
                </Text>
              </View>

              <View style={styles.metaRow}>
                <MapPin size={13} color={Palette.slate500} style={styles.metaIcon} />
                <Text style={styles.metaLabel}>District:</Text>
                <Text style={styles.metaValue}>{card.districtName}</Text>
              </View>
            </View>

            {/* Validity and Status Bar */}
            <View style={styles.validityBar}>
              <View style={styles.validityDates}>
                <Calendar size={13} color={Palette.slate500} style={styles.metaIcon} />
                <Text style={styles.validityText}>
                  Valid: {card.validFrom} – {card.validUntil}
                </Text>
              </View>

              <StatusBadge
                label={card.statusDisplay}
                variant={card.membershipStatus === 'active' ? 'success' : 'warning'}
                size="sm"
              />
            </View>
          </View>
        ) : (
          /* -------------------- BACK SIDE -------------------- */
          <View style={styles.cardBody}>
            {/* Emergency & Vital Information */}
            <View style={styles.backVitalsGrid}>
              <View style={styles.vitalCard}>
                <Droplet size={14} color={Palette.dangerText} />
                <View style={styles.vitalTextWrap}>
                  <Text style={styles.vitalLabel}>Blood Group</Text>
                  <Text style={styles.vitalValue}>
                    {card.bloodGroup || 'Not Specified'}
                  </Text>
                </View>
              </View>

              <View style={styles.vitalCard}>
                <Phone size={14} color={Palette.navy800} />
                <View style={styles.vitalTextWrap}>
                  <Text style={styles.vitalLabel}>Emergency Contact</Text>
                  <Text style={styles.vitalValue}>
                    {card.emergencyContact || 'Not Registered'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Embedded QR Verification Preview */}
            <QrVerificationCard
              token={card.verificationToken}
              verificationUrl={card.verificationUrl}
              status={card.verificationStatus}
              entityTitle={`${card.fullName} (${card.classification})`}
              entityNumber={card.memberId}
            />

            {/* Institutional Disclaimer */}
            <View style={styles.backDisclaimerBox}>
              <Text style={styles.backDisclaimerText}>
                This official digital identification card is issued under the authority of the Hindustan Scouts & Guides Association, Telangana State Branch. Non-transferable. Must be produced on demand at all state rallies, troop parades, and camps.
              </Text>
            </View>
          </View>
        )}

        {/* Card Footer Bar */}
        <View style={styles.cardFooterBar}>
          <Text style={styles.footerNote}>
            {card.isMock ? 'MOCK CREDENTIAL PROTOTYPE' : 'AUTHENTICATED LEDGER ID'}
          </Text>
          <Pressable
            style={styles.flipActionBtn}
            onPress={() => setActiveSide(activeSide === 'front' ? 'back' : 'front')}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel={`Flip card to ${activeSide === 'front' ? 'back' : 'front'}`}
          >
            <RotateCcw size={12} color={Palette.slate700} />
            <Text style={styles.flipActionText}>
              {activeSide === 'front' ? 'View Back & QR' : 'View Front ID'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Action Row */}
      <View style={styles.cardActionsRow}>
        <Button
          label="Share ID Reference"
          onPress={handleShareId}
          variant="outline"
          size="sm"
          leftIcon={<Share2 size={14} color={Palette.slate800} />}
        />

        <Button
          label={showFullDetails ? 'Hide Verification Log' : 'Inspect Identity Ledger'}
          onPress={() => setShowFullDetails(!showFullDetails)}
          variant="ghost"
          size="sm"
          rightIcon={
            showFullDetails ? (
              <ChevronUp size={14} color={Palette.slate800} />
            ) : (
              <ChevronDown size={14} color={Palette.slate800} />
            )
          }
        />
      </View>

      {/* Expandable Verification Ledger Details */}
      {showFullDetails ? (
        <Card style={styles.ledgerCard}>
          <CardBody style={styles.ledgerBody}>
            <View style={styles.ledgerHeaderRow}>
              <Shield size={16} color={Palette.green700} />
              <Text style={styles.ledgerHeaderTitle}>
                Cryptographic Identity Record
              </Text>
            </View>

            <View style={styles.ledgerItem}>
              <Text style={styles.ledgerLabel}>Full Legal Name</Text>
              <Text style={styles.ledgerValue}>{card.fullName}</Text>
            </View>

            <View style={styles.ledgerItem}>
              <Text style={styles.ledgerLabel}>HSGA Member ID</Text>
              <Text style={styles.ledgerValue}>{card.memberId}</Text>
            </View>

            <View style={styles.ledgerItem}>
              <Text style={styles.ledgerLabel}>State Branch</Text>
              <Text style={styles.ledgerValue}>{card.stateBranch}</Text>
            </View>

            <View style={styles.ledgerItem}>
              <Text style={styles.ledgerLabel}>Verification Token</Text>
              <Text style={styles.ledgerValue}>{card.verificationToken}</Text>
            </View>

            <View style={styles.ledgerItem}>
              <Text style={styles.ledgerLabel}>Ledger Timestamp</Text>
              <Text style={styles.ledgerValue}>
                Recorded at {card.validFrom} 09:00:00 IST
              </Text>
            </View>

            <View style={styles.prototypeNotice}>
              <Text style={styles.prototypeNoticeText}>
                Frontend Prototype Notice: The identity credentials above simulate the upcoming digital member registry for the Telangana State Branch.
              </Text>
            </View>
          </CardBody>
        </Card>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: Spacing.lg,
  },
  switcherContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.full,
    padding: 3,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  segmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    minHeight: TouchTarget.minHeight,
    gap: 6,
  },
  segmentBtnActive: {
    backgroundColor: Palette.navy800,
  },
  segmentText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  segmentTextActive: {
    color: Palette.white,
    fontWeight: Typography.fontWeights.bold,
  },
  changeIdentityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Palette.white,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate300,
    minHeight: TouchTarget.minHeight,
    gap: 4,
  },
  changeIdentityText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate700,
  },
  incompleteBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Palette.amber50,
    borderWidth: 1,
    borderColor: Palette.amber100,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  incompleteIcon: {
    marginRight: Spacing.xs,
    marginTop: 2,
  },
  incompleteTextWrap: {
    flex: 1,
  },
  incompleteTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.amber700,
    marginBottom: 2,
  },
  incompleteDesc: {
    fontSize: 11,
    color: Palette.amber700,
    lineHeight: 15,
  },
  idCardSurface: {
    backgroundColor: Palette.white,
    borderRadius: BorderRadius.xl,
    borderWidth: 2,
    overflow: 'hidden',
    shadowColor: Palette.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  headerEmblemWrap: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  orgMainTitle: {
    color: Palette.white,
    fontSize: 11,
    fontWeight: Typography.fontWeights.bold,
    letterSpacing: 0.5,
  },
  orgSubTitle: {
    color: Palette.slate200,
    fontSize: 9,
    fontWeight: Typography.fontWeights.medium,
    letterSpacing: 0.3,
  },
  goldDivider: {
    height: 3,
    backgroundColor: Palette.amber600,
  },
  cardBody: {
    padding: Spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  avatarFrame: {
    width: 72,
    height: 72,
    borderRadius: BorderRadius.lg,
    borderWidth: 2,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: Palette.slate100,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  classificationTag: {
    position: 'absolute',
    bottom: -6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
  },
  classificationTagText: {
    color: Palette.white,
    fontSize: 8,
    fontWeight: Typography.fontWeights.bold,
    textTransform: 'uppercase',
  },
  profileTextWrap: {
    flex: 1,
  },
  memberName: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    lineHeight: Typography.lineHeights.lg,
  },
  memberIdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.slate100,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  memberIdLabel: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.medium,
    color: Palette.slate500,
  },
  memberIdText: {
    fontSize: 11,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  stageText: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate700,
  },
  metaSection: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    gap: 4,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaIcon: {
    marginRight: 6,
  },
  metaLabel: {
    fontSize: 11,
    color: Palette.slate500,
    width: 80,
  },
  metaValue: {
    flex: 1,
    fontSize: 11,
    color: Palette.slate800,
    fontWeight: Typography.fontWeights.medium,
  },
  validityBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
  },
  validityDates: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  validityText: {
    fontSize: 10,
    color: Palette.slate600,
    fontWeight: Typography.fontWeights.medium,
  },
  backVitalsGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  vitalCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.slate200,
    padding: Spacing.sm,
    gap: Spacing.xs,
  },
  vitalTextWrap: {
    flex: 1,
  },
  vitalLabel: {
    fontSize: 9,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
    textTransform: 'uppercase',
  },
  vitalValue: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    marginTop: 1,
  },
  backDisclaimerBox: {
    backgroundColor: Palette.slate50,
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
    marginTop: Spacing.sm,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  backDisclaimerText: {
    fontSize: 9,
    color: Palette.slate600,
    lineHeight: 13,
    textAlign: 'center',
  },
  cardFooterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: Palette.slate100,
    borderTopWidth: 1,
    borderTopColor: Palette.slate200,
  },
  footerNote: {
    fontSize: 9,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate500,
    letterSpacing: 0.5,
  },
  flipActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 4,
    minHeight: TouchTarget.minHeight,
  },
  flipActionText: {
    fontSize: 10,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  ledgerCard: {
    marginTop: Spacing.md,
    backgroundColor: Palette.white,
    borderColor: Palette.slate200,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
  },
  ledgerBody: {
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  ledgerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
    marginBottom: Spacing.xs,
  },
  ledgerHeaderTitle: {
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
    textTransform: 'uppercase',
  },
  ledgerItem: {
    marginBottom: 4,
  },
  ledgerLabel: {
    fontSize: 10,
    color: Palette.slate500,
    fontWeight: Typography.fontWeights.medium,
  },
  ledgerValue: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.navy800,
    fontWeight: Typography.fontWeights.semibold,
  },
  prototypeNotice: {
    backgroundColor: Palette.slate50,
    padding: Spacing.xs,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.xs,
  },
  prototypeNoticeText: {
    fontSize: 9,
    color: Palette.slate600,
    lineHeight: 12,
  },
});
