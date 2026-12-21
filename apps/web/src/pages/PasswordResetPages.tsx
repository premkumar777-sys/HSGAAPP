import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link } from 'react-router';

import emblem from '@/assets/hsga-emblem.png';
import { TwoStepCodeForm } from '@/components/TwoStep';
import { Button, LoadingState } from '@/components/ui';
import { MIN_PASSWORD_LENGTH, passwordResetService } from '@/services/passwordResetService';
import type { ResetLinkState } from '@/services/passwordResetService';

function ResetShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <img src={emblem} alt="HSGA Telangana emblem" />
          <h1>HSGA Admin Portal</h1>
        </div>
        <div className="card">
          <div className="card-body">
            <h2>{title}</h2>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

/** Public: asks for a reset email. The answer never says whether the account exists. */
export function ForgotPasswordPage() {
  // Never pre-filled.
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSending(true);
    try {
      await passwordResetService.requestEmail(email);
      setSent(true);
    } catch (err) {
      setError(errorText(err, 'Could not send the email. Try again.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <ResetShell title="Forgot your password?">
      {sent ? (
        <>
          <div className="alert alert-info" role="status">
            If an account uses this email address, an email with a reset link is on its way. Open it on any phone or
            computer within one hour. Check the spam folder if it does not arrive in a few minutes.
          </div>
          <Link to="/login">Back to sign in</Link>
        </>
      ) : (
        <>
          <p className="muted">
            Enter the email address you sign in with. We will email you a link to choose a new one.
          </p>
          {error ? (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          ) : null}
          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="reset-email">Email address</label>
              <input
                id="reset-email"
                className="input"
                type="email"
                autoComplete="username"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button type="submit" block loading={sending}>
              Email me a reset link
            </Button>
          </form>
          <p className="muted small">
            Members who sign in with a Member ID: ask your Scout Master or Guide Captain to reset your password.
          </p>
          <Link to="/login">Back to sign in</Link>
        </>
      )}
    </ResetShell>
  );
}

/** Public: opened from the reset email. */
export function ResetPasswordPage() {
  const [state, setState] = useState<ResetLinkState | 'checking' | 'done'>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    passwordResetService.linkState().then(
      (s) => active && setState(s),
      () => active && setState('expired'),
    );
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await passwordResetService.setPassword(password);
      setState('done');
    } catch (err) {
      setError(errorText(err, 'Could not save the password. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  if (state === 'checking') {
    return (
      <ResetShell title="Choose a new password">
        <LoadingState label="Checking your reset link…" />
      </ResetShell>
    );
  }

  if (state === 'no_link' || state === 'expired') {
    return (
      <ResetShell title="Reset link not valid">
        <div className="alert alert-danger" role="alert">
          {state === 'expired'
            ? 'This reset link has expired or was already used. Links work once, for one hour.'
            : 'Open this page from the link in your reset email.'}
        </div>
        <Link to="/forgot-password">Ask for a new reset email</Link>
      </ResetShell>
    );
  }

  if (state === 'done') {
    return (
      <ResetShell title="Password changed">
        <div className="alert alert-info" role="status">
          Your new password is saved. For safety you are signed out on every device: sign in again with the new
          password.
        </div>
        <Link to="/login">Go to sign in</Link>
      </ResetShell>
    );
  }

  if (state === 'needs_code') {
    return (
      <ResetShell title="Enter your code">
        <p className="muted">
          Your account uses two-step sign-in. Enter the 6-digit code from your authenticator app before choosing a new
          password.
        </p>
        <TwoStepCodeForm
          submitLabel="Continue"
          onSubmit={async (code) => {
            await passwordResetService.verifyCode(code);
            setState('ready');
          }}
        />
        <p className="muted small">Lost your phone? Ask your administrator to reset your two-step sign-in first.</p>
      </ResetShell>
    );
  }

  return (
    <ResetShell title="Choose a new password">
      {error ? (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      ) : null}
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="new-password">New password (at least {MIN_PASSWORD_LENGTH} characters)</label>
          <input
            id="new-password"
            className="input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="confirm-password">Confirm new password</label>
          <input
            id="confirm-password"
            className="input"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        <Button type="submit" block loading={saving}>
          Save password
        </Button>
      </form>
    </ResetShell>
  );
}
