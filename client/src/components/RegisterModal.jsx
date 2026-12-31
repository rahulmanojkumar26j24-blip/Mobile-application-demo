import { useRef, useState } from 'react';
import { Button, Modal, TextField } from './ui';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+]?[\d\s\-()]{7,20}$/;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

const INITIAL_FORM = {
  full_name: '',
  email: '',
  phone: '',
  password: '',
  neighbourhood: '',
  role: 'parent',
  photo_data: '',
};

function getPasswordStrength(password) {
  const checks = {
    length: password.length >= 8,
    mixed: /[a-z]/.test(password) && /[A-Z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };

  const score = Object.values(checks).filter(Boolean).length;

  const meta =
    password.length === 0
      ? { label: '', tone: 'empty', percent: 0 }
      : score <= 1
        ? { label: 'Weak', tone: 'weak', percent: 25 }
        : score === 2
          ? { label: 'Fair', tone: 'fair', percent: 50 }
          : score === 3
            ? { label: 'Good', tone: 'good', percent: 75 }
            : { label: 'Strong', tone: 'strong', percent: 100 };

  return { checks, score, ...meta };
}

export function RegisterModal({ open, apiBase, onClose, onRegistered }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);
  const fileInputRef = useRef(null);

  const strength = getPasswordStrength(form.password);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
    if (serverError) setServerError('');
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrors((prev) => ({
        ...prev,
        photo_data: 'Please choose an image file (JPG, PNG, or WebP).',
      }));
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setErrors((prev) => ({
        ...prev,
        photo_data: 'Please keep your optional photo under 2 MB.',
      }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      updateField('photo_data', String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    updateField('photo_data', '');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function validate() {
    const next = {};
    if (form.full_name.trim().length < 2) {
      next.full_name = 'Please enter your full name.';
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (!PHONE_REGEX.test(form.phone.trim())) {
      next.phone = 'Please enter a valid phone number.';
    }
    if (form.password.length < 8) {
      next.password = 'Use at least 8 characters for your password.';
    }
    if (form.neighbourhood.trim().length < 2) {
      next.neighbourhood = 'Please enter your neighbourhood.';
    }
    if (form.role !== 'parent' && form.role !== 'caregiver') {
      next.role = 'Please select Parent or Caregiver.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError('');
    if (!validate()) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${apiBase}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          email: form.email.trim().toLowerCase(),
          full_name: form.full_name.trim(),
          phone: form.phone.trim(),
          neighbourhood: form.neighbourhood.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.fieldErrors) setErrors((prev) => ({ ...prev, ...data.fieldErrors }));
        setServerError(data.error || 'Could not complete registration.');
        return;
      }

      setCreatedUser(data.user);
      onRegistered?.(data.user, data.token);
    } catch {
      setServerError('Could not reach the LeafCare server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    setForm(INITIAL_FORM);
    setErrors({});
    setServerError('');
    setCreatedUser(null);
    setShowPassword(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose?.();
  }

  const initials = (createdUser?.full_name || form.full_name || 'LC')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <Modal
      open={open}
      title={createdUser ? 'Welcome to LeafCare!' : 'Create your account'}
      subtitle={
        createdUser
          ? 'Your profile has been created safely.'
          : 'Sign up as a parent or caregiver to connect with nearby families.'
      }
      onClose={handleClose}
      footer={
        createdUser ? (
          <Button variant="primary" onClick={handleClose}>
            Explore LeafCare
          </Button>
        ) : (
          <>
            <Button variant="secondary" type="button" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="register-form"
              isLoading={submitting}
            >
              Create account
            </Button>
          </>
        )
      }
    >
      {createdUser ? (
        <div className="reg-success">
          <div className="reg-success__avatar">
            {createdUser.photo_data ? (
              <img src={createdUser.photo_data} alt={createdUser.full_name} />
            ) : (
              <span>{initials}</span>
            )}
          </div>
          <h3>{createdUser.full_name}</h3>
          <span className="status-badge active">{createdUser.role}</span>
          <p className="reg-success__meta">
            {createdUser.email} · {createdUser.neighbourhood}
          </p>
          <div className="reg-safety-box">
            Joining LeafCare does not equal a background check. Always verify
            references and meet first before confirming support.
          </div>
        </div>
      ) : (
        <form id="register-form" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="reg-alert" role="alert">
              {serverError}
            </div>
          )}

          {/* Role selector */}
          <div className="ui-field" style={{ marginBottom: 14 }}>
            <span className="ui-field__label">I am joining as a</span>
            <div className="role-toggle" role="radiogroup" aria-label="Select role">
              {[
                { value: 'parent', label: 'Parent', desc: 'Seeking family help' },
                { value: 'caregiver', label: 'Caregiver', desc: 'Offering local care' },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={form.role === option.value}
                  className={`role-option ${form.role === option.value ? 'selected' : ''}`}
                  onClick={() => updateField('role', option.value)}
                >
                  <strong>{option.label}</strong>
                  <span>{option.desc}</span>
                </button>
              ))}
            </div>
            {errors.role && <span className="ui-field__error">{errors.role}</span>}
          </div>

          <div className="ui-form-grid">
            <TextField
              id="reg-name"
              label="Full name"
              placeholder="e.g. Ananya Sharma"
              value={form.full_name}
              error={errors.full_name}
              onChange={(e) => updateField('full_name', e.target.value)}
            />
            <TextField
              id="reg-phone"
              label="Phone number"
              type="tel"
              placeholder="e.g. +91 98765 43210"
              value={form.phone}
              error={errors.phone}
              onChange={(e) => updateField('phone', e.target.value)}
            />
            <TextField
              id="reg-email"
              label="Email address"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              error={errors.email}
              onChange={(e) => updateField('email', e.target.value)}
            />
            <TextField
              id="reg-neighbourhood"
              label="Neighbourhood"
              placeholder="e.g. Greenwood Lane"
              value={form.neighbourhood}
              error={errors.neighbourhood}
              onChange={(e) => updateField('neighbourhood', e.target.value)}
            />

            {/* Password with strength meter */}
            <div className="ui-field ui-field--full">
              <label className="ui-field__label" htmlFor="reg-password">
                Password
              </label>
              <div className="password-wrap">
                <input
                  id="reg-password"
                  className="ui-input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Create a strong password (min 8 characters)"
                  value={form.password}
                  aria-invalid={Boolean(errors.password)}
                  onChange={(e) => updateField('password', e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.password && (
                <span className="ui-field__error" role="alert">
                  {errors.password}
                </span>
              )}

              <div className="strength-box">
                <div className="strength-header">
                  <span>Password strength</span>
                  <strong className={`strength-label ${strength.tone}`}>
                    {strength.label || 'Enter password'}
                  </strong>
                </div>
                <div className="strength-track" aria-hidden="true">
                  <div
                    className={`strength-fill ${strength.tone}`}
                    style={{ width: `${strength.percent}%` }}
                  />
                </div>
                <div className="strength-checks">
                  <span className={strength.checks.length ? 'met' : ''}>8+ chars</span>
                  <span className={strength.checks.mixed ? 'met' : ''}>A–Z & a–z</span>
                  <span className={strength.checks.number ? 'met' : ''}>Number</span>
                  <span className={strength.checks.symbol ? 'met' : ''}>Symbol</span>
                </div>
              </div>
            </div>

            {/* Optional photo */}
            <div className="ui-field ui-field--full">
              <span className="ui-field__label">Profile photo (optional)</span>
              <div className="photo-upload">
                <div className="photo-preview">
                  {form.photo_data ? (
                    <img src={form.photo_data} alt="Selected profile preview" />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>
                <div className="photo-controls">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    id="reg-photo"
                    className="sr-only"
                    onChange={handlePhotoChange}
                  />
                  <label htmlFor="reg-photo" className="ui-btn ui-btn--secondary ui-btn--sm">
                    {form.photo_data ? 'Change photo' : 'Upload photo'}
                  </label>
                  {form.photo_data && (
                    <button
                      type="button"
                      className="photo-remove"
                      onClick={removePhoto}
                    >
                      Remove
                    </button>
                  )}
                  <span className="ui-field__hint">JPG, PNG, or WebP up to 2 MB.</span>
                </div>
              </div>
              {errors.photo_data && (
                <span className="ui-field__error" role="alert">
                  {errors.photo_data}
                </span>
              )}
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
