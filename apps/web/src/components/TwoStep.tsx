import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';

import { Button, LoadingState } from '@/components/ui';
import type { TwoStepSetUp } from '@/services/types';

/** One 6-digit code field with its own error and busy state. */
export function TwoStepCodeForm({
  submitLabel,
  onSubmit,
}: {
  submitLabel: string;
  onSubmit: (code: string) => Promise<void>;
}) {
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check the code. Try again.');
      setCode('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error ? (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="two-step-code">6-digit code</label>
        <input
          id="two-step-code"
          className="input two-step-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
        />
      </div>
      <Button type="submit" block loading={submitting}>
        {submitLabel}
      </Button>
    </form>
  );
}

/** Scan a QR code with an authenticator app, then confirm with its first code. */
export function TwoStepSetUpPanel({
  start,
  confirm,
}: {
  start: () => Promise<TwoStepSetUp>;
  confirm: (factorId: string, code: string) => Promise<void>;
}) {
  const [setUp, setSetUp] = useState<TwoStepSetUp | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    let active = true;
    start()
      .then((s) => {
        if (active) setSetUp(s);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not start the set-up. Try again.');
      });
    return () => {
      active = false;
    };
  }, [start, attempt]);

  if (error) {
    return (
      <div>
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setError('');
            setAttempt((n) => n + 1);
          }}>
          Try again
        </Button>
      </div>
    );
  }
  if (!setUp) return <LoadingState label="Preparing your code…" />;

  return (
    <div className="two-step-setup">
      <ol className="two-step-steps">
        <li>
          Install an authenticator app on your phone, for example Google Authenticator or Microsoft Authenticator. It
          works without the internet and costs nothing.
        </li>
        <li>
          In the app, add an account and scan this QR code.
          <div className="two-step-qr">
            <img src={setUp.qrCode} alt="QR code to scan with your authenticator app" width={180} height={180} />
          </div>
          {showKey ? (
            <p className="two-step-key">
              Key: <code>{setUp.secret.replace(/(.{4})/g, '$1 ').trim()}</code>
            </p>
          ) : (
            <button type="button" className="link-button" onClick={() => setShowKey(true)}>
              Can't scan? Type a key instead
            </button>
          )}
        </li>
        <li>Enter the 6-digit code the app shows for HSGA Telangana.</li>
      </ol>
      <TwoStepCodeForm submitLabel="Turn on two-step sign-in" onSubmit={(code) => confirm(setUp.factorId, code)} />
    </div>
  );
}
