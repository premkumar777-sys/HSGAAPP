import { FunctionsHttpError } from '@supabase/supabase-js';
import { Linking } from 'react-native';

import { AppConfig } from '@/constants/config';
import { supabase } from '@/lib/supabase';

/**
 * Documents (PRD §20). Files are in a private bucket: uploads and downloads
 * go through the document-file Edge Function, which hands out a short-lived
 * signed link after the database checks permission. Same rules as the web
 * portal.
 */

export type DocumentOwnerType = 'school' | 'member' | 'leader' | 'event';

export interface DocumentType {
  code: string;
  name: string;
  appliesTo: DocumentOwnerType;
  sensitive: boolean;
  expiryRequired: boolean;
}

export interface DocumentItem {
  id: string;
  typeCode: string;
  typeName: string;
  /** Null when restricted and this user may not open it. */
  title: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  sensitive: boolean;
  canOpen: boolean;
  canManage: boolean;
  versionNo: number | null;
  fileName: string | null;
  sizeBytes: number | null;
  uploadedByName: string;
}

/** A file chosen on the phone: from the camera, photos or files. */
export interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
}

export interface NewDocument {
  /** Set to upload a new version of an existing document. */
  documentId?: string;
  ownerType?: DocumentOwnerType;
  ownerId?: string;
  typeCode?: string;
  title: string;
  issueDate: string;
  expiryDate: string;
  sensitive: boolean;
  file: PickedFile;
}

export const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const MAX_BYTES = 10 * 1024 * 1024;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const orNull = (value: string) => (value.trim() ? value.trim() : null);

function dbMessage(error: { code?: string; message?: string } | null, fallback: string): string {
  if (!error) return fallback;
  if (error.code === '22023' && error.message) return error.message;
  if (error.code === '42501') return 'You do not have permission to do this.';
  if (error.code === '54000' && error.message) return error.message;
  return fallback;
}

async function functionError(error: unknown, fallback: string): Promise<Error> {
  if (error instanceof FunctionsHttpError) {
    const body = (await error.context.json().catch(() => null)) as { error?: string } | null;
    return new Error(body?.error ?? fallback);
  }
  return new Error('Cannot reach the server. Check your internet connection.');
}

/** Checks a typed date (YYYY-MM-DD); empty is allowed. */
export function validDate(value: string): boolean {
  const v = value.trim();
  if (!v) return true;
  if (!DATE.test(v)) return false;
  const parsed = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(v);
}

export const formatDocDate = (value: string | null) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

export const formatSize = (bytes: number | null) =>
  bytes === null ? '' : bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`;

/** Days from today (IST) to the date; negative once past. */
export function daysUntil(date: string): number {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export const documentService = {
  async types(ownerType: DocumentOwnerType): Promise<DocumentType[]> {
    const { data, error } = await supabase
      .from('document_types')
      .select('code, name, applies_to, sensitive, expiry_required')
      .eq('active', true)
      .eq('applies_to', ownerType)
      .order('sort_order');
    if (error) throw new Error('Unable to load document types.');
    return (data ?? []).map((t) => ({
      code: t.code,
      name: t.name,
      appliesTo: t.applies_to as DocumentOwnerType,
      sensitive: t.sensitive,
      expiryRequired: t.expiry_required,
    }));
  },

  async list(ownerType: DocumentOwnerType, ownerId: string): Promise<DocumentItem[]> {
    const { data, error } = await supabase.rpc('list_documents', {
      p_owner_type: ownerType,
      p_owner_id: ownerId,
      p_view: 'active',
    });
    if (error) throw new Error(dbMessage(error, 'Unable to load documents.'));
    return (data ?? []).map((d) => ({
      id: d.id,
      typeCode: d.type_code,
      typeName: d.type_name,
      title: d.title,
      issueDate: d.issue_date,
      expiryDate: d.expiry_date,
      sensitive: d.sensitive,
      canOpen: d.can_open,
      canManage: d.can_manage,
      versionNo: d.version_no,
      fileName: d.file_name,
      sizeBytes: d.size_bytes,
      uploadedByName: d.uploaded_by_name,
    }));
  },

  /** Start, signed upload, finish. The file is read from the phone only here. */
  async upload(input: NewDocument): Promise<void> {
    const { file } = input;
    if (!ALLOWED_TYPES.includes(file.mimeType)) throw new Error('Upload a PDF, JPEG, PNG or WebP file.');
    let bytes: ArrayBuffer;
    try {
      bytes = await (await fetch(file.uri)).arrayBuffer();
    } catch {
      throw new Error('Could not read the file on this phone. Choose it again.');
    }
    if (bytes.byteLength < 1) throw new Error('The file is empty. Choose it again.');
    if (bytes.byteLength > MAX_BYTES) throw new Error('Files can be up to 10 MB. Take the photo again or choose a smaller file.');

    const { data: started, error: startError } = await supabase.rpc('begin_document_upload', {
      p_document_id: input.documentId ?? null,
      p_owner_type: input.ownerType ?? null,
      p_owner_id: input.ownerId ?? null,
      p_type_code: input.typeCode ?? null,
      p_title: input.title.trim(),
      p_issue_date: orNull(input.issueDate),
      p_expiry_date: orNull(input.expiryDate),
      p_sensitive: input.sensitive,
      p_file_name: file.name,
      p_mime_type: file.mimeType,
      p_size_bytes: bytes.byteLength,
    } as never);
    const versionId = Array.isArray(started) ? started[0]?.version_id : undefined;
    if (startError || !versionId) throw new Error(dbMessage(startError, 'Could not start the upload.'));

    const { data: target, error: signError } = await supabase.functions.invoke<{ path: string; token: string }>(
      'document-file',
      { body: { action: 'upload', versionId } },
    );
    if (signError || !target) throw await functionError(signError, 'Could not start the upload. Try again.');

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .uploadToSignedUrl(target.path, target.token, bytes, { contentType: file.mimeType });
    if (uploadError) throw new Error('The file did not upload. Check your connection and try again.');

    const { error: finishError } = await supabase.rpc('finish_document_upload', { p_version_id: versionId });
    if (finishError) throw new Error(dbMessage(finishError, 'Could not save the document.'));
  },

  /** Records the download, then opens a link valid for one minute. */
  async open(documentId: string): Promise<void> {
    const { data, error } = await supabase.functions.invoke<{ path: string }>('document-file', {
      body: { action: 'download', documentId, versionId: null },
    });
    if (error || !data?.path?.startsWith('/object/sign/documents/')) {
      throw await functionError(error, 'Could not open the file. Try again.');
    }
    await Linking.openURL(`${AppConfig.supabase.url}/storage/v1${data.path}`);
  },
};
