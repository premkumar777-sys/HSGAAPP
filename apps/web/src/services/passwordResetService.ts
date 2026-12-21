import { authLinkFailed, openedFromRecoveryLink, supabase } from '@/lib/supabase';

/** Members sign in with a Member ID; their account email is never deliverable. */
const MEMBER_LOGIN_DOMAIN = '@members.hsga-tg.invalid';

export const MIN_PASSWORD_LENGTH = 10;

export type ResetLinkState = 'no_link' | 'expired' | 'needs_code' | 'ready';

export class ResetError extends Error {}

/**
 * "Forgot password?" for staff (real email addresses). The email link opens
 * /reset-password on this portal, which works for links asked for from the
 * phone app too (the link carries the session itself, so any browser works).
 */
export const passwordResetService = {
  /** Always looks the same whether or not the account exists. */
  async requestEmail(email: string): Promise<void> {
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new ResetError('Enter your email address.');
    if (address.endsWith(MEMBER_LOGIN_DOMAIN)) {
      throw new ResetError('Members: ask your Scout Master or Guide Captain to reset your password.');
    }
    const { error } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (!error) return;
    if (error.status === 429 || error.code === 'over_email_send_rate_limit') {
      throw new ResetError('Too many reset emails were asked for. Wait an hour and try again.');
    }
    throw new ResetError('Could not send the email. Check your connection and try again.');
  },

  /** What the reset page can do with the link it was opened from. */
  async linkState(): Promise<ResetLinkState> {
    if (authLinkFailed) return 'expired';
    const { data } = await supabase.auth.getSession();
    if (!openedFromRecoveryLink) return 'no_link';
    if (!data.session) return 'expired';
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    return level?.nextLevel === 'aal2' && level.currentLevel !== 'aal2' ? 'needs_code' : 'ready';
  },

  /** Accounts with two-step sign-in confirm with a code before the password changes. */
  async verifyCode(code: string): Promise<void> {
    const digits = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(digits)) throw new ResetError('Enter the 6-digit code from your authenticator app.');
    const { data } = await supabase.auth.mfa.listFactors();
    const factor = data?.totp[0];
    if (!factor) throw new ResetError('Two-step sign-in is not set up for this account.');
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: digits });
    if (!error) return;
    if (error.code === 'mfa_verification_failed') {
      await supabase.rpc('record_failed_two_step', { p_app: 'web' }).then(
        () => undefined,
        () => undefined,
      );
      throw new ResetError('That code is not right. Codes change every 30 seconds: enter the one showing now.');
    }
    throw new ResetError('Could not check the code. Try again.');
  },

  /** Sets the new password, records it, then signs the account out everywhere. */
  async setPassword(password: string): Promise<void> {
    if (password.length < MIN_PASSWORD_LENGTH) throw new ResetError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      if (error.code === 'same_password') throw new ResetError('Choose a password different from your old one.');
      if (error.code === 'weak_password') throw new ResetError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
      if (error.code === 'session_expired' || error.code === 'session_not_found') {
        throw new ResetError('This reset link has expired. Ask for a new email.');
      }
      throw new ResetError('Could not save the password. Try again.');
    }
    // Audit log entry; clears a pending "choose a new password". Not fatal.
    await supabase.rpc('complete_password_change').then(
      () => undefined,
      () => undefined,
    );
    // Whoever might have had the old password loses access everywhere.
    await supabase.auth.signOut({ scope: 'global' }).catch(() => supabase.auth.signOut({ scope: 'local' }));
  },
};
