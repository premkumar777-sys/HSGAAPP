import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FileQuestion, FileText, History, Phone, ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { useAuth } from '@/auth/AuthContext';
import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, EmptyState, ErrorState, LoadingIndicator, StatusBadge } from '@/components/ui';
import {
  classLabel,
  formatDate,
  GuardianContacts,
  MemberHistoryEntry,
  MemberRecord,
  memberService,
} from '@/services/memberService';

export default function StudentDetailScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const params = useLocalSearchParams<{ studentId?: string }>();
  const studentId = typeof params.studentId === 'string' ? params.studentId : undefined;

  const [loading, setLoading] = useState(Boolean(studentId));
  const [error, setError] = useState<string | null>(null);
  const [student, setStudent] = useState<MemberRecord | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // State is set only in promise callbacks; results from a stale run are ignored.
  useEffect(() => {
    if (!studentId) return;
    let active = true;
    memberService
      .getMember(studentId)
      .then((data) => {
        if (!active) return;
        setStudent(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load the member.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId, reloadKey]);

  const retry = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const handleBackToRoster = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/students');
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ headerTitle: 'Member' }} />
        <View style={styles.centerContainer}>
          <LoadingIndicator message="Loading member record..." />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ headerTitle: 'Member' }} />
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
          <Card style={styles.errorCard}>
            <ErrorState message={error} onRetry={retry} />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!studentId || !student) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom']}>
        <Stack.Screen options={{ headerTitle: 'Member Not Found' }} />
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
          <Card style={styles.errorCard}>
            <EmptyState
              title="Member Not Found"
              description="This member is not in your unit or school. They may have been transferred."
              icon={<FileQuestion size={44} color={Palette.slate400} />}
              actionLabel="Back to My Students"
              onAction={handleBackToRoster}
            />
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const classText = classLabel(student);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ headerTitle: student.fullName, headerBackTitle: 'Students' }} />

      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        {/* Identity */}
        <Card style={styles.sectionCard}>
          <View style={styles.identityRow}>
            <View style={styles.identityText}>
              <Text style={styles.name}>{student.fullName}</Text>
              <Text style={styles.memberCode}>{student.memberCode}</Text>
            </View>
            <StatusBadge
              label={student.status === 'active' ? 'Active' : 'Inactive'}
              variant={student.status === 'active' ? 'success' : 'neutral'}
              size="sm"
            />
          </View>
          <View style={styles.grid}>
            <Field label="Section" value={student.wing === 'guides' ? 'Guides' : student.wing === 'scouts' ? 'Scouts' : '—'} />
            <Field label="Unit" value={student.unitName} />
            <Field label="School" value={student.schoolName} />
            <Field label="Class" value={classText ?? '—'} />
            <Field label="Academic year" value={student.academicYear ?? '—'} />
            <Field label="Date of birth" value={formatDate(student.dateOfBirth)} />
            <Field label="Joined" value={formatDate(student.joinedOn)} />
            <Field label="Valid until" value={formatDate(student.validUntil)} />
          </View>
        </Card>

        <HistoryCard memberId={student.id} />

        <GuardianCard memberId={student.id} />

        {can('documents.read') ? (
          <Card style={styles.sectionCard}>
            <View style={styles.cardTitleRow}>
              <FileText size={18} color={Palette.navy800} />
              <Text style={styles.cardTitle}>Documents</Text>
            </View>
            <Text style={styles.helpText}>Consent forms, medical certificates and other documents for this member.</Text>
            <Button
              label="Open documents"
              variant="outline"
              onPress={() =>
                router.push({
                  pathname: '/documents',
                  params: { ownerType: 'member', ownerId: student.id, name: student.fullName },
                })
              }
            />
          </Card>
        ) : null}

        <View style={styles.footerNote}>
          <ShieldAlert size={14} color={Palette.slate400} style={styles.footerIcon} />
          <Text style={styles.footerNoteText}>
            Syllabus progress and badges are under Training. Member details are edited on the HSGA web portal.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value || '—'}</Text>
    </View>
  );
}

/** Restricted details: loaded only on request, and every load is audited. */
function GuardianCard({ memberId }: { memberId: string }) {
  const [contacts, setContacts] = useState<GuardianContacts | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reveal = () => {
    setBusy(true);
    setError(null);
    memberService
      .getGuardianContacts(memberId)
      .then(setContacts)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Unable to load contact details.'))
      .finally(() => setBusy(false));
  };

  return (
    <Card style={styles.sectionCard}>
      <View style={styles.cardTitleRow}>
        <ShieldCheck size={18} color={Palette.navy800} />
        <Text style={styles.cardTitle}>Parent / guardian contact</Text>
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {!contacts ? (
        <>
          <Text style={styles.helpText}>
            Restricted. Each time these details are shown, it is recorded in the audit log.
          </Text>
          <Button label="Show contact details" onPress={reveal} variant="outline" loading={busy} />
        </>
      ) : (
        <View style={styles.grid}>
          <Field
            label="Parent / guardian"
            value={
              contacts.guardianName
                ? `${contacts.guardianName}${contacts.guardianRelationship ? ` (${contacts.guardianRelationship})` : ''}`
                : '—'
            }
          />
          <PhoneField label="Guardian phone" phone={contacts.guardianPhone} />
          <Field label="Emergency contact" value={contacts.emergencyContactName ?? '—'} />
          <PhoneField label="Emergency phone" phone={contacts.emergencyContactPhone} />
        </View>
      )}
    </Card>
  );
}

/** The member's timeline, newest first; first five lines until expanded. */
function HistoryCard({ memberId }: { memberId: string }) {
  const [entries, setEntries] = useState<MemberHistoryEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    memberService
      .getHistory(memberId)
      .then((rows) => {
        if (!active) return;
        setEntries(rows);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load the history.');
      });
    return () => {
      active = false;
    };
  }, [memberId, reloadKey]);

  const visible = entries ? (showAll ? entries : entries.slice(0, 5)) : [];

  return (
    <Card style={styles.sectionCard}>
      <View style={styles.cardTitleRow}>
        <History size={18} color={Palette.navy800} />
        <Text style={styles.cardTitle}>History</Text>
      </View>
      {error ? (
        <>
          <Text style={styles.errorText}>{error}</Text>
          <Button label="Try again" variant="outline" onPress={() => setReloadKey((k) => k + 1)} />
        </>
      ) : !entries ? (
        <Text style={styles.helpText}>Loading…</Text>
      ) : entries.length === 0 ? (
        <Text style={styles.helpText}>Nothing recorded yet.</Text>
      ) : (
        <>
          {visible.map((entry, index) => (
            <View key={`${entry.occurredOn}-${entry.title}-${index}`} style={styles.historyRow}>
              <Text style={styles.historyDate}>{formatDate(entry.occurredOn)}</Text>
              <View style={styles.historyText}>
                <Text style={styles.historyTitle}>{entry.title}</Text>
                {entry.detail ? <Text style={styles.historyDetail}>{entry.detail}</Text> : null}
              </View>
            </View>
          ))}
          {entries.length > 5 ? (
            <Button
              label={showAll ? 'Show less' : `Show all ${entries.length}`}
              variant="ghost"
              size="sm"
              onPress={() => setShowAll((v) => !v)}
            />
          ) : null}
        </>
      )}
    </Card>
  );
}

function PhoneField({ label, phone }: { label: string; phone: string | null }) {
  if (!phone) return <Field label={label} value="—" />;
  const dial = phone.replace(/[^\d+]/g, '');
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        accessible={true}
        accessibilityRole="link"
        accessibilityLabel={`Call ${label}`}
        onPress={() => void Linking.openURL(`tel:${dial}`)}
        style={styles.phoneRow}>
        <Phone size={14} color={Palette.navy800} />
        <Text style={styles.phoneText}>{phone}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  historyRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Palette.slate100,
  },
  historyDate: {
    width: 92,
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate500,
  },
  historyText: {
    flex: 1,
  },
  historyTitle: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate900,
    fontWeight: Typography.fontWeights.medium,
  },
  historyDetail: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
    marginTop: Spacing.xxs,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Palette.slate50,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  errorCard: {
    backgroundColor: Palette.white,
    paddingVertical: Spacing.md,
    marginTop: Spacing.xl,
  },
  sectionCard: {
    backgroundColor: Palette.white,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.slate200,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  identityText: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  name: {
    fontSize: Typography.fontSizes.lg,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  memberCode: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate600,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  field: {
    width: '50%',
    paddingVertical: Spacing.xs,
    paddingRight: Spacing.sm,
  },
  fieldLabel: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate500,
  },
  fieldValue: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.slate900,
    marginTop: 2,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  cardTitle: {
    fontSize: Typography.fontSizes.base,
    fontWeight: Typography.fontWeights.semibold,
    color: Palette.navy800,
  },
  helpText: {
    fontSize: Typography.fontSizes.xs,
    color: Palette.slate600,
    lineHeight: 16,
    marginBottom: Spacing.md,
  },
  errorText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.dangerText,
    marginBottom: Spacing.sm,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: 2,
    minHeight: 32,
  },
  phoneText: {
    fontSize: Typography.fontSizes.sm,
    color: Palette.navy800,
    textDecorationLine: 'underline',
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.xl,
    borderRadius: BorderRadius.md,
  },
  footerIcon: {
    marginRight: Spacing.xs,
  },
  footerNoteText: {
    flex: 1,
    fontSize: 11,
    color: Palette.slate500,
    lineHeight: 15,
  },
});
