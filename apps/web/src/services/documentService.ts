import { FunctionsHttpError } from '@supabase/supabase-js';

import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export type DocumentOwnerType = 'school' | 'member' | 'leader' | 'event';
export type DocumentView = 'active' | 'archived' | 'expiring';

export interface DocumentType {
  code: string;
  name: string;
  appliesTo: DocumentOwnerType;
  sensitive: boolean;
  expiryRequired: boolean;
}

export interface DocumentItem {
  id: string;
  ownerType: DocumentOwnerType;
  ownerId: string;
  ownerName: string;
  ownerDetail: string | null;
  typeCode: string;
  typeName: string;
  /** Null when the document is restricted and the viewer may not open it. */
  title: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  sensitive: boolean;
  canOpen: boolean;
  canManage: boolean;
  status: 'active' | 'archived';
  versionNo: number | null;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  uploadedByName: string;
  uploadedAt: string | null;
  archiveReason: string | null;
}

export interface DocumentVersion {
  id: string;
  versionNo: number;
  fileName: string;
  sizeBytes: number;
  issueDate: string | null;
  expiryDate: string | null;
  uploadedByName: string;
  uploadedAt: string;
  isCurrent: boolean;
}

export interface LeaderOption {
  userId: string;
  name: string;
  roles: string;
}

export interface DocumentDetails {
  title: string;
  issueDate: string;
  expiryDate: string;
  sensitive: boolean;
}

export interface NewDocument extends DocumentDetails {
  /** Set to replace the file of an existing document. */
  documentId?: string;
  ownerType?: DocumentOwnerType;
  ownerId?: string;
  typeCode?: string;
  file: File;
}

export const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const MAX_BYTES = 10 * 1024 * 1024;

/** The error the Edge Function sent, or a general one. */
async function functionError(error: unknown, fallback: string): Promise<Error> {
  if (error instanceof FunctionsHttpError) {
    const body = (await error.context.json().catch(() => null)) as { error?: string } | null;
    return new Error(body?.error ?? fallback);
  }
  return new Error('Could not reach the server. Check your connection and try again.');
}

const orNull = (value: string) => (value.trim() ? value : null);

export const documentService = {
  async types(): Promise<DocumentType[]> {
    const { data, error } = await supabase
      .from('document_types')
      .select('code, name, applies_to, sensitive, expiry_required')
      .eq('active', true)
      .order('sort_order');
    if (error) throw new Error(friendlyDbError(error, 'Unable to load document types.'));
    return (data ?? []).map((t) => ({
      code: t.code,
      name: t.name,
      appliesTo: t.applies_to as DocumentOwnerType,
      sensitive: t.sensitive,
      expiryRequired: t.expiry_required,
    }));
  },

  async list(view: DocumentView, ownerType?: DocumentOwnerType, ownerId?: string): Promise<DocumentItem[]> {
    const { data, error } = await supabase.rpc('list_documents', {
      p_view: view,
      ...(ownerType && ownerId ? { p_owner_type: ownerType, p_owner_id: ownerId } : {}),
    });
    if (error) throw new Error(friendlyDbError(error, 'Unable to load documents.'));
    return (data ?? []).map((d) => ({
      id: d.id,
      ownerType: d.owner_type as DocumentOwnerType,
      ownerId: d.owner_id,
      ownerName: d.owner_name,
      ownerDetail: d.owner_detail,
      typeCode: d.type_code,
      typeName: d.type_name,
      title: d.title,
      issueDate: d.issue_date,
      expiryDate: d.expiry_date,
      sensitive: d.sensitive,
      canOpen: d.can_open,
      canManage: d.can_manage,
      status: d.status as 'active' | 'archived',
      versionNo: d.version_no,
      fileName: d.file_name,
      mimeType: d.mime_type,
      sizeBytes: d.size_bytes,
      uploadedByName: d.uploaded_by_name,
      uploadedAt: d.uploaded_at,
      archiveReason: d.archive_reason,
    }));
  },

  async versions(documentId: string): Promise<DocumentVersion[]> {
    const { data, error } = await supabase.rpc('list_document_versions', { p_document_id: documentId });
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the versions.'));
    return (data ?? []).map((v) => ({
      id: v.id,
      versionNo: v.version_no,
      fileName: v.file_name,
      sizeBytes: v.size_bytes,
      issueDate: v.issue_date,
      expiryDate: v.expiry_date,
      uploadedByName: v.uploaded_by_name,
      uploadedAt: v.uploaded_at,
      isCurrent: v.is_current,
    }));
  },

  async leaderOptions(): Promise<LeaderOption[]> {
    const { data, error } = await supabase.rpc('document_leader_options');
    if (error) throw new Error(friendlyDbError(error, 'Unable to load leaders.'));
    return (data ?? []).map((l) => ({ userId: l.user_id, name: l.display_name, roles: l.roles }));
  },

  /** Uploads a new document or a new version: start, signed upload, finish. */
  async upload(input: NewDocument): Promise<void> {
    const { file } = input;
    if (!ALLOWED_TYPES.includes(file.type)) throw new Error('Upload a PDF, JPEG, PNG or WebP file.');
    if (file.size > MAX_BYTES) throw new Error('Files can be up to 10 MB.');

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
      p_mime_type: file.type,
      p_size_bytes: file.size,
    } as never);
    const versionId = Array.isArray(started) ? started[0]?.version_id : undefined;
    if (startError || !versionId) throw new Error(friendlyDbError(startError, 'Could not start the upload.'));

    const { data: target, error: signError } = await supabase.functions.invoke<{ path: string; token: string }>(
      'document-file',
      { body: { action: 'upload', versionId } },
    );
    if (signError || !target) throw await functionError(signError, 'Could not start the upload. Try again.');

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .uploadToSignedUrl(target.path, target.token, file, { contentType: file.type });
    if (uploadError) throw new Error('The file did not upload. Check your connection and try again.');

    const { error: finishError } = await supabase.rpc('finish_document_upload', { p_version_id: versionId });
    if (finishError) throw new Error(friendlyDbError(finishError, 'Could not save the document.'));
  },

  async updateDetails(documentId: string, details: DocumentDetails): Promise<void> {
    const { error } = await supabase.rpc('update_document_details', {
      p_document_id: documentId,
      p_title: details.title.trim(),
      p_issue_date: orNull(details.issueDate),
      p_expiry_date: orNull(details.expiryDate),
      p_sensitive: details.sensitive,
    } as never);
    if (error) throw new Error(friendlyDbError(error, 'Could not save the changes.'));
  },

  async archive(documentId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('archive_document', { p_document_id: documentId, p_reason: reason.trim() });
    if (error) throw new Error(friendlyDbError(error, 'Could not archive the document.'));
  },

  /** Records the download, then hands the browser a link valid for one minute. */
  async download(documentId: string, versionId?: string): Promise<void> {
    const { data, error } = await supabase.functions.invoke<{ path: string }>('document-file', {
      body: { action: 'download', documentId, versionId: versionId ?? null },
    });
    if (error || !data?.path?.startsWith('/object/sign/documents/')) {
      throw await functionError(error, 'Could not open the file. Try again.');
    }
    const link = document.createElement('a');
    link.href = `${import.meta.env.VITE_SUPABASE_URL as string}/storage/v1${data.path}`;
    link.rel = 'noopener';
    link.click();
  },
};
