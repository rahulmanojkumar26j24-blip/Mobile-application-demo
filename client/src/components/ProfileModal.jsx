import { useEffect, useRef, useState } from 'react';
import { Button, Modal, TextAreaField, TextField } from './ui';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

function buildFormFromUser(user) {
  return {
    full_name: user?.full_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    neighbourhood: user?.neighbourhood || '',
    photo_data: user?.photo_data || '',
    bio: user?.bio || '',
    experience: user?.experience || '',
    skills: user?.skills || '',
    availability: user?.availability || '',
    current_password: '',
    new_password: '',
  };
}

export function ProfileModal({ open, user, token, apiBase, onClose, onUpdated }) {
  const [form, setForm] = useState(() => buildFormFromUser(user));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (open && user) {
      setForm(buildFormFromUser(user));
      setErrors({});
      setServerError('');
      setShowPasswords(false);
    }
  }, [open, user]);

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
        photo_data: 'Please keep your profile photo under 2 MB.',
      }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => updateField('photo_data', String(reader.result || ''));
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    updateField('photo_data', '');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleSave(event) {
    event.preventDefault();
    setServerError('');
    setErrors({});

    try {
      setSaving(true);
      const res = await fetch(`${apiBase}/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setServerError(data.error || 'Could not save your profile.');
        return;
      }

      onUpdated?.(data.user);
      onClose?.();
    } catch {
      setServerError('Could not reach the LeafCare server.');
    } finally {
      setSaving(false);
    }
  }

  const initials = (form.full_name || 'LC')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  return (
    <Modal
      open={open}
      title="Your profile"
      subtitle="Update your contact details, bio, childcare experience, skills, availability, or password."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            type="submit"
            form="profile-edit-form"
            isLoading={saving}
          >
            Save changes
          </Button>
        </>
      }
    >
      <form id="profile-edit-form" onSubmit={handleSave} noValidate>
        {serverError && (
          <div className="reg-alert" role="alert">
            {serverError}
          </div>
        )}

        {/* Photo upload */}
        <div className="ui-field" style={{ marginBottom: 16 }}>
          <span className="ui-field__label">Profile photo</span>
          <div className="photo-upload">
            <div className="photo-preview">
              {form.photo_data ? (
                <img src={form.photo_data} alt={form.full_name || 'Profile'} />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div className="photo-controls">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                id="profile-photo"
                className="sr-only"
                onChange={handlePhotoChange}
              />
              <label htmlFor="profile-photo" className="ui-btn ui-btn--secondary ui-btn--sm">
                {form.photo_data ? 'Change photo' : 'Upload photo'}
              </label>
              {form.photo_data && (
                <button type="button" className="photo-remove" onClick={removePhoto}>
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

        <div className="ui-form-grid">
          <TextField
            id="prof-name"
            label="Full name"
            value={form.full_name}
            error={errors.full_name}
            onChange={(e) => updateField('full_name', e.target.value)}
          />
          <TextField
            id="prof-neighbourhood"
            label="Neighbourhood"
            value={form.neighbourhood}
            error={errors.neighbourhood}
            onChange={(e) => updateField('neighbourhood', e.target.value)}
          />
          <TextField
            id="prof-email"
            label="Email address"
            type="email"
            value={form.email}
            error={errors.email}
            onChange={(e) => updateField('email', e.target.value)}
          />
          <TextField
            id="prof-phone"
            label="Phone number"
            type="tel"
            value={form.phone}
            error={errors.phone}
            onChange={(e) => updateField('phone', e.target.value)}
          />
          <TextAreaField
            id="prof-bio"
            label="Short bio"
            rows={2}
            placeholder="Share a warm introduction for nearby families..."
            value={form.bio}
            onChange={(e) => updateField('bio', e.target.value)}
          />
          <TextAreaField
            id="prof-experience"
            label="Childcare experience"
            rows={2}
            placeholder="e.g. 3 years supporting toddlers and school-age kids"
            value={form.experience}
            onChange={(e) => updateField('experience', e.target.value)}
          />
          <TextField
            id="prof-skills"
            label="Skills"
            full
            placeholder="e.g. Homework help, First aid, Meal prep, Pet friendly"
            value={form.skills}
            onChange={(e) => updateField('skills', e.target.value)}
          />
          <TextField
            id="prof-availability"
            label="Availability"
            full
            placeholder="e.g. Weekdays 3:30 PM – 6:30 PM, Saturday mornings"
            value={form.availability}
            onChange={(e) => updateField('availability', e.target.value)}
          />

          <div className="ui-field ui-field--full" style={{ marginTop: 6 }}>
            <div className="auth-row" style={{ marginBottom: 4 }}>
              <span className="ui-field__label">Change password (optional)</span>
              <button
                type="button"
                className="link-btn"
                onClick={() => setShowPasswords((prev) => !prev)}
              >
                {showPasswords ? 'Hide passwords' : 'Show passwords'}
              </button>
            </div>
          </div>

          <TextField
            id="prof-cur-pass"
            label="Current password"
            type={showPasswords ? 'text' : 'password'}
            placeholder="Leave blank to keep current"
            value={form.current_password}
            error={errors.current_password}
            onChange={(e) => updateField('current_password', e.target.value)}
          />
          <TextField
            id="prof-new-pass"
            label="New password"
            type={showPasswords ? 'text' : 'password'}
            placeholder="Min 8 characters"
            value={form.new_password}
            error={errors.new_password}
            onChange={(e) => updateField('new_password', e.target.value)}
          />
        </div>
      </form>
    </Modal>
  );
}
