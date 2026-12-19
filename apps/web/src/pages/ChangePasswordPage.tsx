import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui';

const MIN_LENGTH = 10;

export function ChangePasswordPage() {
  const { session, changePassword, signOut } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const forced = session?.user.mustChangePassword ?? false;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (password.length < MIN_LENGTH) {
      setError(`Use at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await changePassword(password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the password. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="card">
          <div className="card-body">
            <h2>Choose a new password</h2>
            {forced ? (
              <div className="alert alert-info">
                Your administrator gave you a temporary password. Choose your own to continue.
              </div>
            ) : null}
            {error ? (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            ) : null}
            <form onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="new-password">New password</label>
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
              <Button type="submit" block loading={submitting}>
                Save password
              </Button>
              {forced ? (
                <Button variant="outline" block onClick={() => void signOut()} type="button">
                  Sign out
                </Button>
              ) : null}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
