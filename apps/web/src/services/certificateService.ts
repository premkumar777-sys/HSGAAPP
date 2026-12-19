import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import type {
  Certificate,
  CertificateQueueItem,
  CertificateSnapshot,
  CertificateStatus,
  CertificateTemplate,
  PublicVerification,
} from './types';

export interface TemplateInput {
  title: string;
  body: string;
  signatoryName: string;
  signatoryDesignation: string;
  requiresApproval: boolean;
  active: boolean;
}

export interface ICertificateService {
  /** Certificates in the caller's scope, newest first; optionally for one member. */
  list(memberId?: string): Promise<Certificate[]>;
  get(id: string): Promise<Certificate | null>;
  getQueue(): Promise<CertificateQueueItem[]>;
  recommend(memberId: string, levelId: string, note: string): Promise<string>;
  decide(id: string, decision: string, note: string): Promise<string>;
  revoke(id: string, reason: string): Promise<void>;
  /** Returns the new certificate's id. */
  reissue(id: string, reason: string): Promise<string>;
  getTemplates(): Promise<CertificateTemplate[]>;
  saveTemplate(id: string, input: TemplateInput): Promise<void>;
  /** Public: no sign-in needed. Null when the token matches no issued certificate. */
  verify(token: string): Promise<PublicVerification | null>;
}

/** The public page the QR code opens. */
export function verificationUrl(token: string): string {
  const base = (import.meta.env.VITE_PUBLIC_PORTAL_URL as string | undefined) ?? window.location.origin;
  return `${base.replace(/\/$/, '')}/verify/${token}`;
}

const CERTIFICATE_FIELDS =
  'id, member_id, level_id, status, completion_date, recommended_by_name, recommended_at, recommendation_note, ' +
  'verified_by_name, verified_at, approved_by_name, approved_at, decision_note, certificate_number, ' +
  'verification_token, issued_on, snapshot, revoked_by_name, revoked_at, revocation_reason, replaces_id, ' +
  'members(member_code, full_name, unit_id), training_levels(name)';

interface CertificateRow {
  id: string;
  member_id: string;
  level_id: string;
  status: string;
  completion_date: string;
  recommended_by_name: string | null;
  recommended_at: string;
  recommendation_note: string | null;
  verified_by_name: string | null;
  verified_at: string | null;
  approved_by_name: string | null;
  approved_at: string | null;
  decision_note: string | null;
  certificate_number: string | null;
  verification_token: string | null;
  issued_on: string | null;
  snapshot: unknown;
  revoked_by_name: string | null;
  revoked_at: string | null;
  revocation_reason: string | null;
  replaces_id: string | null;
  members: { member_code: string; full_name: string; unit_id: string } | null;
  training_levels: { name: string } | null;
}

async function unitNames(): Promise<Map<string, string>> {
  const { data, error } = await supabase.from('units').select('id, name');
  if (error) throw new Error('Unable to load units.');
  return new Map(data.map((u) => [u.id, u.name]));
}

function toCertificate(r: CertificateRow, units: Map<string, string>, replacedBy: Map<string, string>): Certificate {
  return {
    id: r.id,
    memberId: r.member_id,
    memberCode: r.members?.member_code ?? '',
    memberName: r.members?.full_name ?? '',
    unitName: units.get(r.members?.unit_id ?? '') ?? '',
    levelId: r.level_id,
    levelName: r.training_levels?.name ?? '',
    status: r.status as CertificateStatus,
    completionDate: r.completion_date,
    recommendedByName: r.recommended_by_name,
    recommendedAt: r.recommended_at,
    recommendationNote: r.recommendation_note,
    verifiedByName: r.verified_by_name,
    verifiedAt: r.verified_at,
    approvedByName: r.approved_by_name,
    approvedAt: r.approved_at,
    decisionNote: r.decision_note,
    certificateNumber: r.certificate_number,
    verificationToken: r.verification_token,
    issuedOn: r.issued_on,
    snapshot: (r.snapshot as CertificateSnapshot | null) ?? null,
    revokedByName: r.revoked_by_name,
    revokedAt: r.revoked_at,
    revocationReason: r.revocation_reason,
    replacesId: r.replaces_id,
    replacedById: replacedBy.get(r.id) ?? null,
  };
}

/**
 * Reads use row-level security; every change goes through database
 * functions that enforce the workflow, check eligibility and audit it.
 */
class SupabaseCertificateService implements ICertificateService {
  async list(memberId?: string): Promise<Certificate[]> {
    let query = supabase.from('certificates').select(CERTIFICATE_FIELDS).order('recommended_at', { ascending: false });
    if (memberId) query = query.eq('member_id', memberId);
    const [rows, units] = await Promise.all([query, unitNames()]);
    if (rows.error) throw new Error('Unable to load certificates.');
    const data = rows.data as unknown as CertificateRow[];
    const replacedBy = new Map(data.filter((r) => r.replaces_id).map((r) => [r.replaces_id as string, r.id]));
    return data.map((r) => toCertificate(r, units, replacedBy));
  }

  async get(id: string): Promise<Certificate | null> {
    const [row, successor, units] = await Promise.all([
      supabase.from('certificates').select(CERTIFICATE_FIELDS).eq('id', id).maybeSingle(),
      supabase.from('certificates').select('id').eq('replaces_id', id).maybeSingle(),
      unitNames(),
    ]);
    if (row.error || successor.error) throw new Error('Unable to load the certificate.');
    if (!row.data) return null;
    const replacedBy = new Map(successor.data ? [[id, successor.data.id]] : []);
    return toCertificate(row.data as unknown as CertificateRow, units, replacedBy);
  }

  async getQueue(): Promise<CertificateQueueItem[]> {
    const [rows, units] = await Promise.all([supabase.rpc('certificate_queue'), unitNames()]);
    if (rows.error) throw new Error('Unable to load the certificate queue.');
    return rows.data.map((r) => ({
      id: r.id,
      step: r.step as 'verify' | 'approve',
      memberId: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      unitName: units.get(r.unit_id) ?? '',
      levelName: r.level_name,
      completionDate: r.completion_date,
      recommendedByName: r.recommended_by_name ?? null,
      recommendedAt: r.recommended_at,
      recommendationNote: r.recommendation_note ?? null,
      verifiedByName: r.verified_by_name ?? null,
      requiresApproval: r.requires_approval,
    }));
  }

  async recommend(memberId: string, levelId: string, note: string): Promise<string> {
    const { data, error } = await supabase.rpc('recommend_certificate', {
      p_member_id: memberId,
      p_level_id: levelId,
      p_note: note,
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not save the recommendation.'));
    return data;
  }

  async decide(id: string, decision: string, note: string): Promise<string> {
    const { data, error } = await supabase.rpc('decide_certificate', {
      p_certificate_id: id,
      p_decision: decision,
      p_note: note,
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not save the decision.'));
    return data;
  }

  async revoke(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('revoke_certificate', { p_certificate_id: id, p_reason: reason });
    if (error) throw new Error(friendlyDbError(error, 'Could not revoke the certificate.'));
  }

  async reissue(id: string, reason: string): Promise<string> {
    const { data, error } = await supabase.rpc('reissue_certificate', { p_certificate_id: id, p_reason: reason });
    if (error) throw new Error(friendlyDbError(error, 'Could not reissue the certificate.'));
    return data;
  }

  async getTemplates(): Promise<CertificateTemplate[]> {
    const { data, error } = await supabase
      .from('certificate_templates')
      .select('*, training_levels(name, sequence)');
    if (error) throw new Error('Unable to load certificate templates.');
    return data
      .map((t) => ({
        id: t.id,
        levelId: t.level_id,
        levelName: t.training_levels?.name ?? '',
        levelSequence: t.training_levels?.sequence ?? 0,
        title: t.title,
        body: t.body,
        signatoryName: t.signatory_name ?? '',
        signatoryDesignation: t.signatory_designation ?? '',
        requiresApproval: t.requires_approval,
        active: t.active,
      }))
      .sort((a, b) => a.levelSequence - b.levelSequence);
  }

  async saveTemplate(id: string, input: TemplateInput): Promise<void> {
    const { error } = await supabase.rpc('save_certificate_template', {
      p_id: id,
      p_details: {
        title: input.title,
        body: input.body,
        signatory_name: input.signatoryName,
        signatory_designation: input.signatoryDesignation,
        requires_approval: input.requiresApproval,
        active: input.active,
      },
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not save the template.'));
  }

  async verify(token: string): Promise<PublicVerification | null> {
    const { data, error } = await supabase.rpc('verify_certificate', { p_token: token });
    if (error) throw new Error('Unable to check the certificate right now. Try again later.');
    const r = data[0];
    if (!r) return null;
    return {
      certificateNumber: r.certificate_number,
      status: r.status as 'issued' | 'revoked',
      title: r.title,
      memberName: r.member_name,
      levelName: r.level_name,
      issuedOn: r.issued_on,
      revokedOn: r.revoked_on ?? null,
      replaced: r.replaced,
      organisationName: r.organisation_name,
    };
  }
}

export const certificateService: ICertificateService = new SupabaseCertificateService();
