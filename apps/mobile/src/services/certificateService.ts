/**
 * Certificates (PRD §14). Row-level security returns a member's own
 * certificates, or those of the members in a leader's scope. Recommending
 * goes through a server function that checks the level is complete.
 *
 * Verifying, approving, revoking and template changes happen on the web portal.
 */
import { supabase } from '@/lib/supabase';

export type CertificateStatus = 'recommended' | 'verified' | 'issued' | 'rework' | 'revoked';

export interface CertificateItem {
  id: string;
  memberId: string;
  memberName: string;
  memberCode: string;
  levelId: string;
  levelName: string;
  status: CertificateStatus;
  completionDate: string;
  recommendedAt: string;
  decisionNote: string | null;
  certificateNumber: string | null;
  verificationToken: string | null;
  issuedOn: string | null;
  /** The wording printed on the certificate (issued or revoked only). */
  title: string | null;
  body: string | null;
  signatory: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
}

export const CERTIFICATE_STATUS: Record<
  CertificateStatus,
  { label: string; variant: 'success' | 'warning' | 'neutral' }
> = {
  recommended: { label: 'With the district', variant: 'warning' },
  verified: { label: 'With the state', variant: 'warning' },
  issued: { label: 'Issued', variant: 'success' },
  rework: { label: 'Sent back', variant: 'warning' },
  revoked: { label: 'Revoked', variant: 'neutral' },
};

export class CertificateError extends Error {}

const LOAD_ERROR = 'Unable to load certificates. Check your connection and try again.';

interface Snapshot {
  title?: string;
  body?: string;
  signatory_name?: string;
  signatory_designation?: string;
}

/**
 * The public page a certificate's QR code opens. Set EXPO_PUBLIC_PORTAL_URL
 * to the web portal's address; in development it falls back to the local
 * portal. Null when no address is known (the QR code is then not shown).
 */
export function verificationUrl(token: string): string | null {
  const base = process.env.EXPO_PUBLIC_PORTAL_URL || (__DEV__ ? 'http://localhost:5180' : '');
  return base ? `${base.replace(/\/+$/, '')}/verify/${token}` : null;
}

class SupabaseCertificateService {
  async list(memberId?: string): Promise<CertificateItem[]> {
    let query = supabase
      .from('certificates')
      .select(
        'id, member_id, level_id, status, completion_date, recommended_at, decision_note, certificate_number, verification_token, issued_on, snapshot, revoked_at, revocation_reason, members(full_name, member_code), training_levels(name)',
      )
      .order('recommended_at', { ascending: false });
    if (memberId) query = query.eq('member_id', memberId);
    const { data, error } = await query;
    if (error) throw new CertificateError(LOAD_ERROR);
    return data.map((c) => {
      const s = (c.snapshot ?? {}) as Snapshot;
      return {
        id: c.id,
        memberId: c.member_id,
        memberName: c.members?.full_name ?? '',
        memberCode: c.members?.member_code ?? '',
        levelId: c.level_id,
        levelName: c.training_levels?.name ?? '',
        status: c.status as CertificateStatus,
        completionDate: c.completion_date,
        recommendedAt: c.recommended_at,
        decisionNote: c.decision_note,
        certificateNumber: c.certificate_number,
        verificationToken: c.verification_token,
        issuedOn: c.issued_on,
        title: s.title ?? null,
        body: s.body ?? null,
        signatory: s.signatory_name
          ? `${s.signatory_name}${s.signatory_designation ? `, ${s.signatory_designation}` : ''}`
          : null,
        revokedAt: c.revoked_at,
        revocationReason: c.revocation_reason,
      };
    });
  }

  async recommend(memberId: string, levelId: string, note: string): Promise<void> {
    const { error } = await supabase.rpc('recommend_certificate', {
      p_member_id: memberId,
      p_level_id: levelId,
      p_note: note,
    });
    if (!error) return;
    if (error.code === '42501') throw new CertificateError('You are not allowed to recommend this member.');
    if (error.code === '22023' && error.message) throw new CertificateError(error.message);
    throw new CertificateError('Could not save the recommendation. Check your connection and try again.');
  }
}

export const certificateService = new SupabaseCertificateService();
