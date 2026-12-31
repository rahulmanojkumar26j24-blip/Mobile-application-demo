import { useState } from 'react';
import { Button, Modal, TextField } from './ui';

export function AuthModal({ open, apiBase, onClose, onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [demoResetCode, setDemoResetCode] = useState('');

  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function resetAll() {
    setMode('login');
    setError('');
    setInfo('');
    setPassword('');
    setResetCode('');
    setNewPassword('');
    setDemoResetCode('');
    setShowPassword(false);
  }

  function handleClose() {
    resetAll();
    onClose?.();
  }

  function fillDemo(demoEmail, demoPassword) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
    setInfo('');
  }

  async function handleLogin(event) {
    event.preventDefault();
    setError('');
    setInfo('');

    try {
      setSubmitting(true);
      const res = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, rememberMe }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Unable to sign in.');
        return;
      }

      onAuthenticated?.({
        token: data.token,
        user: data.user,
        rememberMe,
      });
      handleClose();
    } catch {
      setError('Could not reach the LeafCare server.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgot(event) {
    event.preventDefault();
    setError('');
    setInfo('');
    setDemoResetCode('');

    try {
      setSubmitting(true);
      const res = await fetch(`${apiBase}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not start password reset.');
        return;
      }

      setInfo(data.message || 'Check your email for a reset code.');
      if (data.demoResetToken) {
        setDemoResetCode(data.demoResetToken);
        setResetCode(data.demoResetToken);
      }
      setMode('reset');
    } catch {
      setError('Could not reach the LeafCare server.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReset(event) {
    event.preventDefault();
    setError('');
    setInfo('');

    try {
      setSubmitting(true);
      const res = await fetch(`${apiBase}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetCode.trim(), newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not reset password.');
        return;
      }

      setMode('login');
      setPassword('');
      setNewPassword('');
      setResetCode('');
      setDemoResetCode('');
      setInfo(data.message || 'Password updated. You can sign in now.');
    } catch {
      setError('Could not reach the LeafCare server.');
    } finally {
      setSubmitting(false);
    }
  }

  const titles = {
    login: {
      title: 'Sign in to LeafCare',
      subtitle: 'Access your protected parent, caregiver, or admin dashboard.',
    },
    forgot: {
      title: 'Reset your password',
      subtitle: 'Enter your email address to receive a secure reset code.',
    },
    reset: {
      title: 'Choose a new password',
      subtitle: 'Enter your reset code and a new password (at least 8 characters).',
    },
  };

  return (
    <Modal
      open={open}
      title={titles[mode].title}
      subtitle={titles[mode].subtitle}
      onClose={handleClose}
      footer={
        <>
          <Button variant="secondary" type="button" onClick={handleClose}>
            Cancel
          </Button>
          {mode === 'login' && (
            <Button variant="primary" type="submit" form="login-form" isLoading={submitting}>
              Sign in
            </Button>
          )}
          {mode === 'forgot' && (
            <Button variant="primary" type="submit" form="forgot-form" isLoading={submitting}>
              Send reset code
            </Button>
          )}
          {mode === 'reset' && (
            <Button variant="primary" type="submit" form="reset-form" isLoading={submitting}>
              Update password
            </Button>
          )}
        </>
      }
    >
      {error && <div className="reg-alert" role="alert">{error}</div>}
      {info && <div className="auth-info" role="status">{info}</div>}

      {mode === 'login' && (
        <form id="login-form" onSubmit={handleLogin} className="ui-form-grid">
          <TextField
            id="login-email"
            label="Email address"
            type="email"
            full
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <div className="ui-field ui-field--full">
            <label className="ui-field__label" htmlFor="login-password">
              Password
            </label>
            <div className="password-wrap">
              <input
                id="login-password"
                className="ui-input"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div className="ui-field--full auth-row">
            <label className="remember-check">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Remember me for 30 days</span>
            </label>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setMode('forgot');
                setError('');
                setInfo('');
              }}
            >
              Forgot password?
            </button>
          </div>

          <div className="ui-field--full demo-box">
            <span>Quick demo accounts:</span>
            <div className="demo-btns">
              <button
                type="button"
                className="demo-chip"
                onClick={() => fillDemo('parent@leafcare.dev', 'Parent!123')}
              >
                Parent
              </button>
              <button
                type="button"
                className="demo-chip"
                onClick={() => fillDemo('caregiver@leafcare.dev', 'Caregiver!123')}
              >
                Caregiver
              </button>
              <button
                type="button"
                className="demo-chip"
                onClick={() => fillDemo('admin@leafcare.dev', 'Admin!123')}
              >
                Admin
              </button>
            </div>
          </div>
        </form>
      )}

      {mode === 'forgot' && (
        <form id="forgot-form" onSubmit={handleForgot} className="ui-form-grid">
          <TextField
            id="forgot-email"
            label="Account email"
            type="email"
            full
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <div className="ui-field--full">
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              ← Back to sign in
            </button>
          </div>
        </form>
      )}

      {mode === 'reset' && (
        <form id="reset-form" onSubmit={handleReset} className="ui-form-grid">
          {demoResetCode && (
            <div className="ui-field--full auth-demo-code">
              Demo reset code: <strong>{demoResetCode}</strong>
            </div>
          )}
          <TextField
            id="reset-code"
            label="Reset code"
            full
            required
            value={resetCode}
            onChange={(e) => setResetCode(e.target.value)}
          />
          <TextField
            id="reset-new-password"
            label="New password"
            type="password"
            full
            required
            placeholder="At least 8 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <div className="ui-field--full">
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              ← Back to sign in
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
