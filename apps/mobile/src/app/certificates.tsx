import React, { useCallback, useState } from 'react';
import { Linking, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Award, ChevronRight, X } from 'lucide-react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/auth/AuthContext';
import { BorderRadius, Palette, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { BrandLogo, Button, Card, EmptyState, ErrorState, LoadingIndicator, StatusBadge } from '@/components/ui';
import { QrCode } from '@/components/certificates/QrCode';
import {
  CERTIFICATE_STATUS,
  CertificateItem,
  certificateService,
  verificationUrl,
} from '@/services/certificateService';
import { formatDate } from '@/services/memberService';
import { UserProfile } from '@/services/types';

/**
 * Membership card and certificates. A member sees their own; a leader sees
 * the members in their scope (or one member, from that member's record).
 */
export default function CertificatesScreen() {
  const params = useLocalSearchParams<{ memberId?: string }>();
  const memberId = typeof params.memberId === 'string' ? params.memberId : undefined;
  const { session } = useAuth();
  const user = session?.user;
  const isMember = user?.role === 'member';

  const [items, setItems] = useState<CertificateItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState<CertificateItem | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await certificateService.list(memberId));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load certificates.');
    }
  }, [memberId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (error && !items) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!items || !user) return <LoadingIndicator message="Loading certificates…" />;

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {!memberId ? <MembershipCard user={user} /> : null}

        <Text style={styles.sectionTitle} accessibilityRole="header">
          {isMember ? 'My certificates' : memberId ? `Certificates of ${items[0]?.memberName ?? 'this member'}` : 'Certificates'}
        </Text>

        {items.length === 0 ? (
          <EmptyState
            icon={<Award size={28} color={Palette.slate400} />}
            title="No certificates yet"
            description={
              isMember
                ? 'When you complete a level, your unit leader recommends you for its certificate. It appears here once issued.'
                : 'Recommend a member from their Training page once every mandatory requirement of a level is complete.'
            }
          />
        ) : (
          items.map((c) => {
            const status = CERTIFICATE_STATUS[c.status];
            const viewable = c.status === 'issued' || c.status === 'revoked';
            return (
              <Pressable
                key={c.id}
                disabled={!viewable}
                onPress={() => setOpen(c)}
                accessibilityRole={viewable ? 'button' : undefined}
                accessibilityLabel={`${c.levelName} certificate${isMember ? '' : ` for ${c.memberName}`}, ${status.label}`}
                accessibilityHint={viewable ? 'Shows the certificate and its QR code' : undefined}
                style={({ pressed }) => [pressed && styles.pressed]}>
                <Card style={styles.certCard}>
                  <View style={styles.certIcon}>
                    <Award size={20} color={c.status === 'issued' ? Palette.green700 : Palette.slate500} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.certTitle}>{c.levelName} certificate</Text>
                    {!isMember ? <Text style={styles.certMeta}>{c.memberName}</Text> : null}
                    <Text style={styles.certMeta}>
                      {c.certificateNumber ?? `Level completed ${formatDate(c.completionDate)}`}
                    </Text>
                    {c.status === 'rework' && c.decisionNote ? (
                      <Text style={styles.reworkNote}>Sent back: {c.decisionNote}</Text>
                    ) : null}
                    <View style={styles.certBadge}>
                      <StatusBadge label={status.label} variant={status.variant} size="sm" />
                    </View>
                  </View>
                  {viewable ? <ChevronRight size={18} color={Palette.slate400} /> : null}
                </Card>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      <Modal visible={open !== null} animationType="slide" onRequestClose={() => setOpen(null)}>
        {open ? <CertificateView certificate={open} onClose={() => setOpen(null)} /> : null}
      </Modal>
    </>
  );
}

function MembershipCard({ user }: { user: UserProfile }) {
  const rows: [string, string | undefined][] = [
    ['Member ID', user.memberId],
    ['Unit', user.unitName],
    ['School', user.schoolName],
    ['District', user.districtName],
    ['Valid until', user.validUntil ? formatDate(user.validUntil) : undefined],
  ];
  return (
    <View style={styles.idCard} accessibilityLabel={`Membership card for ${user.fullName}`}>
      <View style={styles.idHead}>
        <BrandLogo size={40} variant="telangana" />
        <View style={styles.flex}>
          <Text style={styles.idOrg}>Hindustan Scouts &amp; Guides Association</Text>
          <Text style={styles.idBranch}>Telangana State Branch</Text>
        </View>
      </View>
      <Text style={styles.idName}>{user.fullName}</Text>
      <Text style={styles.idRole}>{user.roleDisplay}</Text>
      <View style={styles.idRows}>
        {rows
          .filter(([, value]) => Boolean(value))
          .map(([label, value]) => (
            <View key={label} style={styles.idRow}>
              <Text style={styles.idLabel}>{label}</Text>
              <Text style={styles.idValue}>{value}</Text>
            </View>
          ))}
      </View>
      {user.membershipStatus ? (
        <Text style={[styles.idStatus, user.membershipStatus !== 'active' && styles.idStatusInactive]}>
          {user.membershipStatus === 'active' ? 'Active' : 'Not active'}
        </Text>
      ) : null}
    </View>
  );
}

function CertificateView({ certificate: c, onClose }: { certificate: CertificateItem; onClose: () => void }) {
  const url = c.verificationToken ? verificationUrl(c.verificationToken) : null;
  return (
    <SafeAreaView style={styles.modal} edges={['top', 'bottom']}>
      <View style={styles.modalHead}>
        <Text style={styles.modalTitle}>{c.title ?? `${c.levelName} certificate`}</Text>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={12}
          style={styles.closeButton}>
          <X size={22} color={Palette.slate700} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.modalContent}>
        {c.status === 'revoked' ? (
          <View style={styles.revoked} accessibilityRole="alert">
            <Text style={styles.revokedTitle}>This certificate was revoked</Text>
            <Text style={styles.revokedText}>
              {c.revocationReason?.startsWith('Reissued:')
                ? 'It was replaced by a corrected certificate with a new number.'
                : `Reason: ${c.revocationReason ?? 'not given'}`}
            </Text>
          </View>
        ) : null}
        <Text style={styles.certName}>{c.memberName}</Text>
        {c.body ? <Text style={styles.certBody}>{c.body}</Text> : null}
        <View style={styles.idRows}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Certificate number</Text>
            <Text style={styles.detailValue}>{c.certificateNumber}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Issued on</Text>
            <Text style={styles.detailValue}>{formatDate(c.issuedOn)}</Text>
          </View>
          {c.signatory ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Signed by</Text>
              <Text style={styles.detailValue}>{c.signatory}</Text>
            </View>
          ) : null}
        </View>
        {url && c.status === 'issued' ? (
          <View style={styles.qrBlock}>
            <QrCode value={url} label={`QR code to verify certificate ${c.certificateNumber}`} />
            <Text style={styles.qrHint}>Anyone can scan this to check the certificate is genuine.</Text>
            <Button label="Open verification page" variant="outline" onPress={() => void Linking.openURL(url)} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: Palette.slate50 },
  content: { padding: Spacing.lg, paddingBottom: Spacing.huge, gap: Spacing.md },
  sectionTitle: {
    fontSize: Typography.fontSizes.md,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.slate900,
    marginTop: Spacing.sm,
  },
  pressed: { opacity: 0.85 },
  certCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget.minHeight },
  certIcon: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  certTitle: { fontSize: Typography.fontSizes.base, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  certMeta: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, marginTop: 2 },
  certBadge: { flexDirection: 'row', marginTop: Spacing.xs },
  reworkNote: { fontSize: Typography.fontSizes.xs, color: Palette.amber700, marginTop: 2 },

  idCard: {
    backgroundColor: Palette.navy800,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  idHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.md },
  idOrg: { color: Palette.white, fontSize: Typography.fontSizes.sm, fontWeight: Typography.fontWeights.semibold },
  idBranch: { color: Palette.amber500, fontSize: Typography.fontSizes.xs, letterSpacing: 1 },
  idName: { color: Palette.white, fontSize: Typography.fontSizes.xl, fontWeight: Typography.fontWeights.bold },
  idRole: { color: Palette.navy100, fontSize: Typography.fontSizes.sm },
  idRows: { marginTop: Spacing.md, gap: Spacing.sm },
  idRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  idLabel: { color: Palette.navy100, fontSize: Typography.fontSizes.sm },
  idValue: { color: Palette.white, fontSize: Typography.fontSizes.sm, fontWeight: Typography.fontWeights.medium, flexShrink: 1, textAlign: 'right' },
  idStatus: {
    alignSelf: 'flex-start',
    marginTop: Spacing.md,
    color: Palette.green800,
    backgroundColor: Palette.green100,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    fontSize: Typography.fontSizes.xs,
    fontWeight: Typography.fontWeights.semibold,
    overflow: 'hidden',
  },
  idStatusInactive: { color: Palette.slate700, backgroundColor: Palette.slate100 },

  modal: { flex: 1, backgroundColor: Palette.white },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.slate100,
  },
  modalTitle: {
    flex: 1,
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.navy800,
  },
  closeButton: { width: TouchTarget.minHeight, height: TouchTarget.minHeight, alignItems: 'center', justifyContent: 'center' },
  modalContent: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.huge },
  revoked: {
    backgroundColor: Palette.amber50,
    borderColor: Palette.amber100,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: 2,
  },
  revokedTitle: { color: Palette.amber700, fontWeight: Typography.fontWeights.semibold },
  revokedText: { color: Palette.slate700, fontSize: Typography.fontSizes.sm },
  certName: {
    fontSize: Typography.fontSizes.xl,
    fontWeight: Typography.fontWeights.bold,
    color: Palette.slate900,
    textAlign: 'center',
  },
  certBody: { fontSize: Typography.fontSizes.base, color: Palette.slate700, lineHeight: 22, textAlign: 'center' },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
    paddingTop: Spacing.sm,
  },
  detailLabel: { color: Palette.slate500, fontSize: Typography.fontSizes.sm },
  detailValue: { color: Palette.slate900, fontSize: Typography.fontSizes.sm, fontWeight: Typography.fontWeights.semibold, flexShrink: 1, textAlign: 'right' },
  qrBlock: { alignItems: 'center', gap: Spacing.md, marginTop: Spacing.lg },
  qrHint: { color: Palette.slate500, fontSize: Typography.fontSizes.sm, textAlign: 'center' },
});
