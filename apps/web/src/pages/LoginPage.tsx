import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';

import emblem from '@/assets/hsga-emblem.png';
import { useAuth } from '@/auth/AuthContext';
import { TwoStepCodeForm, TwoStepSetUpPanel } from '@/components/TwoStep';
import { Button } from '@/components/ui';

export function LoginPage() {
  const { session, twoStep, signedOutReason, signIn, verifyTwoStep, startTwoStepSetUp, confirmTwoStepSetUp, signOut } =
    useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  // Fields always start empty. Never pre-fill credentials.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (session) return <Navigate to={from} replace />;

  if (twoStep) {
    return (
      <div className="login-page">
        <div className={`login-card${twoStep === 'set_up' ? ' login-card-wide' : ''}`}>
          <div className="login-brand">
            <img src={emblem} alt="HSGA Telangana emblem" />
            <h1>HSGA Admin Portal</h1>
          </div>
          <div className="card">
            <div className="card-body">
              {twoStep === 'verify' ? (
                <>
                  <h2>Enter your code</h2>
                  <p className="muted">Open your authenticator app and enter the 6-digit code for HSGA Telangana.</p>
                  <TwoStepCodeForm
                    submitLabel="Continue"
                    onSubmit={async (code) => {
                      await verifyTwoStep(code);
                      navigate(from, { replace: true });
                    }}
                  />
                  <p className="muted small">Lost your phone? Ask your administrator to reset your two-step sign-in.</p>
                </>
              ) : (
                <>
                  <h2>Set up two-step sign-in</h2>
                  <p className="muted">
                    Your role needs a code from your phone as well as your password. This protects members' data if your
                    password is ever leaked. It takes about two minutes, once.
                  </p>
                  <TwoStepSetUpPanel
                    start={startTwoStepSetUp}
                    confirm={async (factorId, code) => {
                      await confirmTwoStepSetUp(factorId, code);
                      navigate(from, { replace: true });
                    }}
                  />
                </>
              )}
              <Button variant="outline" block type="button" onClick={() => void signOut()}>
                Cancel and sign out
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn({ email, password });
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <img src={emblem} alt="HSGA Telangana emblem" />
          <h1>HSGA Admin Portal</h1>
          <p>Hindustan Scouts &amp; Guides Association · Telangana State Branch</p>
        </div>

        <div className="card">
          <div className="card-body">
            <h2>Sign in</h2>

            {signedOutReason && !error ? (
              <div className="alert alert-info" role="status">
                {signedOutReason}
              </div>
            ) : null}

            {error ? (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  className="input"
                  type="email"
                  autoComplete="username"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" block loading={submitting}>
                Sign in
              </Button>
            </form>
            <p className="login-forgot">
              <Link to="/forgot-password">Forgot password?</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
