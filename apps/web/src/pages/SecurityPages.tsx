import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { TwoStepSetUpPanel } from '@/components/TwoStep';
import { Button, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { securityService } from '@/services/securityService';
import type { SecuritySettings } from '@/services/securityService';

const duration = (minutes: number) => {
  if (minutes % 1440 === 0) return `${minutes / 1440} day${minutes === 1440 ? '' : 's'}`;
  if (minutes % 60 === 0) return `${minutes / 60} hour${minutes === 60 ? '' : 's'}`;
  return `${minutes} minutes`;
};

const WEB_CHOICES = [5, 10, 15, 30, 60, 120, 240, 480];
const MOBILE_CHOICES = [15, 60, 480, 1440, 4320, 10080, 20160, 43200];

/** Every signed-in user: their own two-step sign-in, devices and password. */
export function AccountSecurityPage() {
  const { session, startTwoStepSetUp, confirmTwoStepSetUp, signOutEverywhere } = useAuth();
  const navigate = useNavigate();
  const [settingUp, setSettingUp] = useState(false);
  const [done, setDone] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  const user = session?.user;
  if (!user) return null;

  const handleEverywhere = async () => {
    if (
      !window.confirm(
        'Sign out on every computer and phone where this account is signed in, including this one? ' +
          'Other devices may keep working for up to an hour, until their sign-in expires.',
      )
    ) {
      return;
    }
    setError('');
    setSigningOut(true);
    try {
      await signOutEverywhere();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign out everywhere.');
      setSigningOut(false);
    }
  };

  return (
    <>
      <PageHeader title="Account security" description={`${user.displayName} · ${user.email}`} />
      <div className="stack">
        <div className="card">
          <div className="card-body">
            <h2 className="card-title">
              Two-step sign-in{' '}
              {user.twoStepSetUp ? (
                <StatusBadge label="On" tone="success" />
              ) : (
                <StatusBadge label="Off" tone="neutral" />
              )}
            </h2>
            {done ? (
              <div className="alert alert-success" role="status">
                Two-step sign-in is on. From now on you enter a code from your phone after your password.
              </div>
            ) : null}
            {user.twoStepSetUp ? (
              <p className="muted">
                After your password you enter a 6-digit code from your authenticator app. Lost or changed your phone?
                Ask your administrator to reset it; you then set up the new phone at your next sign-in.
              </p>
            ) : settingUp ? (
              <TwoStepSetUpPanel
                start={startTwoStepSetUp}
                confirm={async (factorId, code) => {
                  await confirmTwoStepSetUp(factorId, code);
                  setSettingUp(false);
                  setDone(true);
                }}
              />
            ) : (
              <>
                <p className="muted">
                  Add a code from your phone to your password, so a leaked password alone cannot open your account. Uses
                  a free authenticator app; no SMS.
                </p>
                <Button onClick={() => setSettingUp(true)}>Set up two-step sign-in</Button>
              </>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <h2 className="card-title">Signed-in devices</h2>
            <p className="muted">
              On this portal you are signed out after {duration(user.idleMinutes)} without activity. If you signed in on
              a shared or lost device, sign out everywhere.
            </p>
            {error ? (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            ) : null}
            <Button variant="outline" loading={signingOut} onClick={() => void handleEverywhere()}>
              Sign out everywhere
            </Button>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <h2 className="card-title">Password</h2>
            <Link className="btn btn-outline" to="/change-password">
              Change password
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

/** State-level administrators: which roles need two-step sign-in, and the idle timeouts. */
export function SignInSecurityPage() {
  const { session } = useAuth();
  const organisationId = session?.user.organisationId ?? '';
  const fetchSettings = useCallback(() => securityService.settings(organisationId), [organisationId]);
  const settings = useServiceData(fetchSettings, 'Unable to load the sign-in security settings.');

  return (
    <>
      <PageHeader
        title="Sign-in security"
        description="Two-step sign-in and automatic sign-out. Every change is recorded in the audit log."
      />
      {settings.loading && !settings.data ? (
        <LoadingState />
      ) : settings.error || !settings.data ? (
        <ErrorState message={settings.error ?? 'Unable to load.'} onRetry={settings.reload} />
      ) : (
        <div className="stack">
          <TwoStepRolesCard organisationId={organisationId} settings={settings.data} onChanged={settings.reload} />
          <TimeoutsCard organisationId={organisationId} settings={settings.data} onChanged={settings.reload} />
        </div>
      )}
    </>
  );
}

function TwoStepRolesCard({
  organisationId,
  settings,
  onChanged,
}: {
  organisationId: string;
  settings: SecuritySettings;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  // Members sign in on the mobile app with their member ID; not offered here.
  const roles = settings.roles.filter((r) => r.code !== 'member');

  const toggle = async (code: string, required: boolean) => {
    setError('');
    setBusy(code);
    try {
      await securityService.setTwoStepRequired(organisationId, code, required);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the setting.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="card">
      <div className="card-body">
        <h2 className="card-title">Two-step sign-in by role</h2>
        <p className="muted">
          People with a ticked role must enter a 6-digit code from an authenticator app after their password, on the
          portal and the mobile app. They set it up at their next sign-in. Anyone who sets it up themselves is always
          asked for the code.
        </p>
        {error ? (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        ) : null}
        <ul className="check-list">
          {roles.map((role) => (
            <li key={role.code}>
              <label>
                <input
                  type="checkbox"
                  checked={role.twoStepRequired}
                  disabled={busy !== null}
                  onChange={(e) => void toggle(role.code, e.target.checked)}
                />
                {role.name}
              </label>
              {busy === role.code ? <span className="spinner" aria-hidden="true" /> : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function TimeoutsCard({
  organisationId,
  settings,
  onChanged,
}: {
  organisationId: string;
  settings: SecuritySettings;
  onChanged: () => void;
}) {
  const [web, setWeb] = useState(settings.webIdleMinutes);
  const [mobile, setMobile] = useState(settings.mobileIdleMinutes);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    tone: 'success' | 'danger';
    text: string;
  } | null>(null);
  const withCurrent = (choices: number[], current: number) =>
    choices.includes(current) ? choices : [...choices, current].sort((a, b) => a - b);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    setSaving(true);
    try {
      await securityService.setTimeouts(organisationId, web, mobile);
      setMessage({
        tone: 'success',
        text: 'Saved. It applies from each person’s next sign-in.',
      });
      onChanged();
    } catch (err) {
      setMessage({
        tone: 'danger',
        text: err instanceof Error ? err.message : 'Could not save.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <div className="card-body">
        <h2 className="card-title">Automatic sign-out</h2>
        <p className="muted">How long a signed-in screen can stay unused before it signs out by itself.</p>
        {message ? (
          <div className={`alert alert-${message.tone}`} role={message.tone === 'danger' ? 'alert' : 'status'}>
            {message.text}
          </div>
        ) : null}
        <form className="form-row" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="web-idle">Web portal</label>
            <select id="web-idle" className="input" value={web} onChange={(e) => setWeb(Number(e.target.value))}>
              {withCurrent(WEB_CHOICES, settings.webIdleMinutes).map((m) => (
                <option key={m} value={m}>
                  {duration(m)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="mobile-idle">Mobile app (not opened for)</label>
            <select
              id="mobile-idle"
              className="input"
              value={mobile}
              onChange={(e) => setMobile(Number(e.target.value))}>
              {withCurrent(MOBILE_CHOICES, settings.mobileIdleMinutes).map((m) => (
                <option key={m} value={m}>
                  {duration(m)}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" loading={saving}>
            Save
          </Button>
        </form>
      </div>
    </div>
  );
}
