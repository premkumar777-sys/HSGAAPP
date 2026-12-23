/**
 * Students do not sign in (HSGA, 23 Dec 2026), so the sign-in screen asks only
 * for an email. The server refuses student accounts too: see
 * docs/data-model.md, "Student sign-in is switched off".
 */
export const MEMBER_LOGIN_ENABLED: boolean = false;

/**
 * Member ID sign-in (handoff decision): every account signs in to Supabase
 * Auth with an email. Members who have no email of their own sign in with
 * their HSGA Member ID, which maps to an internal address on a reserved,
 * never-deliverable domain (.invalid, RFC 2606). The create-member-login
 * Edge Function creates member accounts with exactly this address.
 *
 * TODO(members): confirm the Member ID format with HSGA and validate it here.
 */
export const MEMBER_LOGIN_DOMAIN = 'members.hsga-tg.invalid';

export function memberIdToLoginEmail(memberId: string): string {
  const normalised = memberId.trim().toLowerCase().replace(/\s+/g, '');
  return `${normalised}@${MEMBER_LOGIN_DOMAIN}`;
}

export function isMemberLoginEmail(email: string): boolean {
  return email.toLowerCase().endsWith(`@${MEMBER_LOGIN_DOMAIN}`);
}
