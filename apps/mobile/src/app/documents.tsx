import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, FileText, ImageIcon, Lock } from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/auth/AuthContext';
import { BorderRadius, Palette, Spacing, Typography } from '@/constants/theme';
import { Button, Card, ErrorState, LoadingIndicator, StatusBadge, TextInput } from '@/components/ui';
import {
  daysUntil,
  type DocumentItem,
  type DocumentOwnerType,
  documentService,
  type DocumentType,
  formatDocDate,
  formatSize,
  type PickedFile,
  validDate,
} from '@/services/documentService';

/**
 * Documents of one member (from the member's page), of the signed-in leader
 * (from Profile) or of a camp or event (photos and documents, from the
 * event). Archiving, editing details and older versions are on the web
 * portal.
 */
export default function DocumentsScreen() {
  const params = useLocalSearchParams<{ ownerType?: string; ownerId?: string; name?: string; canAdd?: string }>();
  const ownerType: DocumentOwnerType | null =
    params.ownerType === 'member' || params.ownerType === 'leader' || params.ownerType === 'event'
      ? params.ownerType
      : null;
  const ownerId = typeof params.ownerId === 'string' ? params.ownerId : '';
  const name = typeof params.name === 'string' ? params.name : '';
  const { can, session } = useAuth();
  const own = ownerType === 'leader' && ownerId === session?.user.id;
  const forEvent = ownerType === 'event';
  // For an event the server says whether this person runs it; the server checks again on upload.
  const mayAdd = forEvent ? params.canAdd === '1' : own || can('documents.manage');

  const [documents, setDocuments] = useState<DocumentItem[] | null>(null);
  const [types, setTypes] = useState<DocumentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [form, setForm] = useState<{ replacing?: DocumentItem } | null>(null);
  const [notice, setNotice] = useState('');
  const [openError, setOpenError] = useState('');
  const [opening, setOpening] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!ownerType || !ownerId) return;
    try {
      const [docs, docTypes] = await Promise.all([
        documentService.list(ownerType, ownerId),
        documentService.types(ownerType),
      ]);
      setDocuments(docs);
      setTypes(docTypes);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load documents.');
    }
  }, [ownerType, ownerId]);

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

  const open = (doc: DocumentItem) => {
    setOpenError('');
    setOpening(doc.id);
    documentService
      .open(doc.id)
      .catch((err: unknown) => setOpenError(err instanceof Error ? err.message : 'Could not open the file.'))
      .finally(() => setOpening(null));
  };

  const title = own ? 'My documents' : forEvent ? 'Photos & documents' : 'Documents';
  if (!ownerType || !ownerId) return <ErrorState message="No record selected." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!documents) return <LoadingIndicator message="Loading documents…" />;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ headerTitle: title }} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}>
        {name && !own ? <Text style={styles.owner}>{name}</Text> : null}
        {notice ? (
          <View style={styles.notice} accessibilityRole="alert">
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
        {openError ? <Text style={styles.errorText}>{openError}</Text> : null}

        {form ? (
          <DocumentForm
            ownerType={ownerType}
            ownerId={ownerId}
            types={types}
            replacing={form.replacing}
            onCancel={() => setForm(null)}
            onDone={(message) => {
              setForm(null);
              setNotice(message);
              void load();
            }}
          />
        ) : mayAdd ? (
          <Button label={forEvent ? 'Add photo or document' : 'Add document'} onPress={() => { setNotice(''); setForm({}); }} variant="outline" style={styles.addButton} />
        ) : null}

        {documents.length === 0 ? (
          <Card style={styles.card}>
            <Text style={styles.muted}>No documents yet.</Text>
          </Card>
        ) : (
          documents.map((doc) => (
            <Card key={doc.id} style={styles.card}>
              <View style={styles.rowTop}>
                <View style={styles.flex}>
                  <Text style={styles.docTitle}>{doc.canOpen ? (doc.title ?? doc.typeName) : 'Restricted document'}</Text>
                  {doc.canOpen && doc.title !== doc.typeName ? <Text style={styles.muted}>{doc.typeName}</Text> : null}
                  {!doc.canOpen ? <Text style={styles.muted}>{doc.typeName}</Text> : null}
                </View>
                {doc.sensitive ? (
                  <View style={styles.lock} accessibilityLabel="Restricted">
                    <Lock size={14} color={Palette.slate600} />
                  </View>
                ) : null}
              </View>
              {forEvent ? null : (
                <View style={styles.badges}>
                  <ExpiryBadge date={doc.expiryDate} />
                </View>
              )}
              <Text style={styles.meta}>
                {[doc.issueDate ? `${forEvent ? 'Dated' : 'Issued'} ${formatDocDate(doc.issueDate)}` : '', `v${doc.versionNo}`, formatSize(doc.sizeBytes), doc.uploadedByName]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {!doc.canOpen ? (
                <Text style={styles.muted}>
                  Only district officials, school coordinators and the Super Admin can open restricted documents.
                </Text>
              ) : null}
              <View style={styles.actions}>
                {doc.canOpen ? (
                  <Button label="Open" size="sm" variant="secondary" loading={opening === doc.id} onPress={() => open(doc)} />
                ) : null}
                {doc.canManage && (doc.canOpen || !doc.sensitive) && !form ? (
                  <Button
                    label="New version"
                    size="sm"
                    variant="outline"
                    onPress={() => {
                      setNotice('');
                      setForm({ replacing: doc });
                    }}
                  />
                ) : null}
              </View>
            </Card>
          ))
        )}
        <Text style={styles.footer}>
          Archiving, editing details and earlier versions are on the HSGA web portal. Do not upload Aadhaar cards or
          other identity numbers.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function ExpiryBadge({ date }: { date: string | null }) {
  if (!date) return <StatusBadge label="No expiry" variant="neutral" size="sm" />;
  const left = daysUntil(date);
  if (left < 0) return <StatusBadge label={`Expired ${formatDocDate(date)}`} variant="danger" size="sm" />;
  if (left <= 30) return <StatusBadge label={`Expires ${formatDocDate(date)}`} variant="warning" size="sm" />;
  return <StatusBadge label={`Valid to ${formatDocDate(date)}`} variant="success" size="sm" />;
}

// ---------------------------------------------------------------------------
// Add / new version
// ---------------------------------------------------------------------------

function DocumentForm({
  ownerType,
  ownerId,
  types,
  replacing,
  onCancel,
  onDone,
}: {
  ownerType: DocumentOwnerType;
  ownerId: string;
  types: DocumentType[];
  replacing?: DocumentItem;
  onCancel: () => void;
  onDone: (message: string) => void;
}) {
  const [typeCode, setTypeCode] = useState(replacing?.typeCode ?? types[0]?.code ?? '');
  const type = types.find((t) => t.code === typeCode);
  const [title, setTitle] = useState(replacing?.title ?? '');
  const [issueDate, setIssueDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [sensitive, setSensitive] = useState(replacing?.sensitive ?? false);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pickImage = async (source: 'camera' | 'library') => {
    setError('');
    const permission =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(source === 'camera' ? 'Allow camera access to photograph the document.' : 'Allow photo access to choose a picture.');
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, exif: false };
    const result =
      source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    const mimeType = asset.mimeType ?? 'image/jpeg';
    const extension = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
    setFile({
      uri: asset.uri,
      mimeType,
      name: asset.fileName ?? `document-photo-${new Date().toISOString().slice(0, 10)}.${extension}`,
    });
  };

  const pickPdf = async () => {
    setError('');
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    setFile({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? 'application/pdf' });
  };

  const submit = async () => {
    setError('');
    if (!file) return setError('Photograph the document or choose a file.');
    if (!validDate(issueDate) || !validDate(expiryDate)) return setError('Enter dates as YYYY-MM-DD, for example 2026-06-01.');
    if (type?.expiryRequired && !expiryDate.trim()) return setError('Enter the expiry date for this document.');
    if (ownerType === 'event' && expiryDate.trim()) return setError('Camp and event documents have no expiry date.');
    setBusy(true);
    try {
      await documentService.upload({
        documentId: replacing?.id,
        ownerType: replacing ? undefined : ownerType,
        ownerId: replacing ? undefined : ownerId,
        typeCode: replacing ? undefined : typeCode,
        title,
        issueDate,
        expiryDate,
        sensitive,
        file,
      });
      onDone(replacing ? 'New version uploaded. The earlier file is kept.' : 'Document uploaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload the document.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.formTitle}>{replacing ? `New version: ${replacing.typeName}` : 'Add a document'}</Text>
      {!replacing ? (
        <>
          <Text style={styles.label}>Type</Text>
          <View style={styles.chips}>
            {types.map((t) => (
              <Pressable
                key={t.code}
                onPress={() => setTypeCode(t.code)}
                style={[styles.chip, t.code === typeCode && styles.chipSelected]}
                accessibilityRole="radio"
                accessibilityState={{ selected: t.code === typeCode }}>
                <Text style={[styles.chipText, t.code === typeCode && styles.chipTextSelected]}>
                  {t.name}
                  {t.sensitive ? ' (restricted)' : ''}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      <TextInput label="Title (optional)" value={title} onChangeText={setTitle} placeholder={type?.name} maxLength={120} />
      <TextInput
        label={ownerType === 'event' ? 'Date (optional)' : 'Issued on (optional)'}
        value={issueDate}
        onChangeText={setIssueDate}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      {ownerType === 'event' ? null : (
        <TextInput
          label={type?.expiryRequired ? 'Expires on' : 'Expires on (if any)'}
          value={expiryDate}
          onChangeText={setExpiryDate}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
      )}
      {type?.sensitive ? (
        <Text style={styles.muted}>This type is always restricted.</Text>
      ) : (
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Restricted (only district officials, school coordinators and the Super Admin can open it)</Text>
          <Switch value={sensitive} onValueChange={setSensitive} accessibilityLabel="Restricted" />
        </View>
      )}

      <Text style={styles.label}>File</Text>
      <View style={styles.actions}>
        <Button label="Take photo" size="sm" variant="outline" leftIcon={<Camera size={16} color={Palette.navy800} />} onPress={() => void pickImage('camera')} />
        <Button label="Photos" size="sm" variant="outline" leftIcon={<ImageIcon size={16} color={Palette.navy800} />} onPress={() => void pickImage('library')} />
        <Button label="PDF" size="sm" variant="outline" leftIcon={<FileText size={16} color={Palette.navy800} />} onPress={() => void pickPdf()} />
      </View>
      <Text style={styles.meta}>{file ? `Chosen: ${file.name}` : 'PDF or photo, up to 10 MB.'}</Text>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <View style={styles.actions}>
        <Button label="Upload" onPress={() => void submit()} loading={busy} />
        <Button label="Cancel" variant="ghost" onPress={onCancel} disabled={busy} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.slate50 },
  container: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.huge },
  owner: { fontSize: Typography.fontSizes.lg, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  card: { padding: Spacing.lg, gap: Spacing.sm },
  addButton: { alignSelf: 'flex-start' },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  flex: { flex: 1 },
  docTitle: { fontSize: Typography.fontSizes.md, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  lock: { padding: Spacing.xs, borderRadius: BorderRadius.md, backgroundColor: Palette.slate100 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  meta: { fontSize: Typography.fontSizes.sm, color: Palette.slate500 },
  muted: { fontSize: Typography.fontSizes.sm, color: Palette.slate600, lineHeight: Typography.lineHeights.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.xs },
  footer: { fontSize: Typography.fontSizes.xs, color: Palette.slate500, lineHeight: Typography.lineHeights.xs, marginTop: Spacing.sm },
  notice: { backgroundColor: Palette.successBg, borderColor: Palette.successBorder, borderWidth: 1, borderRadius: BorderRadius.md, padding: Spacing.md },
  noticeText: { color: Palette.successText, fontSize: Typography.fontSizes.sm },
  errorText: { color: Palette.dangerText, fontSize: Typography.fontSizes.sm },
  formTitle: { fontSize: Typography.fontSizes.md, fontWeight: Typography.fontWeights.semibold, color: Palette.slate900 },
  label: { fontSize: Typography.fontSizes.sm, fontWeight: Typography.fontWeights.medium, color: Palette.slate700, marginTop: Spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { borderWidth: 1, borderColor: Palette.slate300, borderRadius: BorderRadius.lg, paddingVertical: Spacing.xs, paddingHorizontal: Spacing.md, minHeight: 36, justifyContent: 'center' },
  chipSelected: { backgroundColor: Palette.navy800, borderColor: Palette.navy800 },
  chipText: { fontSize: Typography.fontSizes.sm, color: Palette.slate700 },
  chipTextSelected: { color: Palette.white },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  switchLabel: { flex: 1, fontSize: Typography.fontSizes.sm, color: Palette.slate700 },
});
