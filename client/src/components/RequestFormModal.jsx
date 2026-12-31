import { useEffect, useState } from 'react';
import { Button, Modal, SelectField, TextAreaField, TextField } from './ui';

const HELP_TYPES = [
  'Childcare',
  'After-school pickup',
  'Homework help',
  'Evening babysitting',
  'Meal prep & home help',
  'Elder Support',
  'Errands',
  'Pet Care',
];

function buildInitial(editingRequest, currentUser) {
  if (editingRequest) {
    return {
      title: editingRequest.title || '',
      summary: editingRequest.summary || '',
      request_date: editingRequest.request_date || '',
      start_time: editingRequest.start_time || '',
      end_time: editingRequest.end_time || '',
      num_children: String(editingRequest.num_children || 1),
      age_range: editingRequest.age_range || '',
      location: editingRequest.location || '',
      category: editingRequest.category || 'Childcare',
      special_notes: editingRequest.special_notes || '',
    };
  }

  return {
    title: '',
    summary: '',
    request_date: '',
    start_time: '',
    end_time: '',
    num_children: '1',
    age_range: '',
    location: currentUser?.neighbourhood || '',
    category: 'Childcare',
    special_notes: '',
  };
}

export function RequestFormModal({
  open,
  editingRequest = null,
  currentUser = null,
  token = '',
  apiBase,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(editingRequest);
  const [step, setStep] = useState('form'); // 'form' | 'confirm'
  const [form, setForm] = useState(() => buildInitial(editingRequest, currentUser));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setStep('form');
      setForm(buildInitial(editingRequest, currentUser));
      setErrors({});
      setServerError('');
    }
  }, [open, editingRequest, currentUser]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (serverError) setServerError('');
  }

  function validate() {
    const next = {};
    if (form.title.trim().length < 4) next.title = 'Enter a short, clear title.';
    if (form.summary.trim().length < 10) next.summary = 'Add a brief description (at least 10 characters).';
    if (!form.request_date) next.request_date = 'Choose a date.';
    if (!form.start_time) next.start_time = 'Choose a start time.';
    if (!form.end_time) next.end_time = 'Choose an end time.';
    if (form.start_time && form.end_time && form.end_time <= form.start_time) {
      next.end_time = 'End time must be after start time.';
    }
    if (!Number(form.num_children) || Number(form.num_children) < 1) {
      next.num_children = 'Enter at least 1 child.';
    }
    if (!form.age_range.trim()) next.age_range = 'Add the age range (e.g. Ages 5–8).';
    if (form.location.trim().length < 2) next.location = 'Add your neighbourhood.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleReview(event) {
    event.preventDefault();
    if (!validate()) return;
    setStep('confirm');
  }

  async function handleConfirmSubmit() {
    try {
      setSubmitting(true);
      setServerError('');
      const url = isEdit
        ? `${apiBase}/requests/${editingRequest.id}`
        : `${apiBase}/requests`;
      const method = isEdit ? 'PUT' : 'POST';

      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify({
          ...form,
          num_children: Number(form.num_children),
          family_name: currentUser?.full_name || 'Community Family',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(data.error || 'Could not save your childcare request.');
        setStep('form');
        return;
      }

      onSaved?.(data, isEdit);
      onClose?.();
    } catch {
      setServerError('Could not reach the LeafCare server.');
      setStep('form');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={
        step === 'confirm'
          ? 'Review & confirm your request'
          : isEdit
            ? 'Edit childcare request'
            : 'Create a childcare request'
      }
      subtitle={
        step === 'confirm'
          ? 'Double-check your details before posting for nearby caregivers.'
          : 'Share the timing, children details, neighbourhood, and any helpful notes.'
      }
      onClose={onClose}
      footer={
        step === 'confirm' ? (
          <>
            <Button variant="secondary" type="button" onClick={() => setStep('form')}>
              ← Edit details
            </Button>
            <Button
              variant="primary"
              type="button"
              isLoading={submitting}
              onClick={handleConfirmSubmit}
            >
              {isEdit ? 'Confirm & save changes' : 'Confirm & post request'}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" type="button" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="childcare-request-form">
              Review request →
            </Button>
          </>
        )
      }
    >
      {serverError && (
        <div className="reg-alert" role="alert">
          {serverError}
        </div>
      )}

      {step === 'confirm' ? (
        <div className="confirm-summary">
          <div className="confirm-header">
            <span className="status-badge pending">{form.category}</span>
            <h3>{form.title}</h3>
            <p>{form.summary}</p>
          </div>
          <div className="detail-grid">
            <div className="detail-item">
              <span>Date</span>
              <strong>{form.request_date}</strong>
            </div>
            <div className="detail-item">
              <span>Time</span>
              <strong>{form.start_time} – {form.end_time}</strong>
            </div>
            <div className="detail-item">
              <span>Neighbourhood</span>
              <strong>{form.location}</strong>
            </div>
            <div className="detail-item">
              <span>Children</span>
              <strong>{form.num_children}</strong>
            </div>
            <div className="detail-item">
              <span>Age range</span>
              <strong>{form.age_range}</strong>
            </div>
            <div className="detail-item">
              <span>Help needed</span>
              <strong>{form.category}</strong>
            </div>
          </div>
          {form.special_notes && (
            <div className="confirm-notes">
              <span>Special notes</span>
              <p>{form.special_notes}</p>
            </div>
          )}
          <div className="reg-safety-box">
            Joining LeafCare does not equal a background check. Always verify
            references and meet first before confirming care.
          </div>
        </div>
      ) : (
        <form
          id="childcare-request-form"
          className="ui-form-grid"
          onSubmit={handleReview}
          noValidate
        >
          <TextField
            id="cr-title"
            label="Title"
            full
            placeholder="e.g. After-school pickup & reading time"
            value={form.title}
            error={errors.title}
            onChange={(e) => updateField('title', e.target.value)}
          />
          <TextAreaField
            id="cr-summary"
            label="Description"
            rows={2}
            placeholder="Briefly describe the routine and what would help most..."
            value={form.summary}
            error={errors.summary}
            onChange={(e) => updateField('summary', e.target.value)}
          />
          <SelectField
            id="cr-category"
            label="Type of help needed"
            options={HELP_TYPES}
            value={form.category}
            onChange={(e) => updateField('category', e.target.value)}
          />
          <TextField
            id="cr-date"
            label="Date"
            type="date"
            value={form.request_date}
            error={errors.request_date}
            onChange={(e) => updateField('request_date', e.target.value)}
          />
          <TextField
            id="cr-start"
            label="Start time"
            type="time"
            value={form.start_time}
            error={errors.start_time}
            onChange={(e) => updateField('start_time', e.target.value)}
          />
          <TextField
            id="cr-end"
            label="End time"
            type="time"
            value={form.end_time}
            error={errors.end_time}
            onChange={(e) => updateField('end_time', e.target.value)}
          />
          <TextField
            id="cr-children"
            label="Number of children"
            type="number"
            min="1"
            max="12"
            value={form.num_children}
            error={errors.num_children}
            onChange={(e) => updateField('num_children', e.target.value)}
          />
          <TextField
            id="cr-age"
            label="Age range"
            placeholder="e.g. Ages 5–8"
            value={form.age_range}
            error={errors.age_range}
            onChange={(e) => updateField('age_range', e.target.value)}
          />
          <TextField
            id="cr-hood"
            label="Neighbourhood"
            full
            placeholder="e.g. Greenwood Lane"
            hint="Avoid sharing your exact house number publicly."
            value={form.location}
            error={errors.location}
            onChange={(e) => updateField('location', e.target.value)}
          />
          <TextAreaField
            id="cr-notes"
            label="Special notes (optional)"
            rows={2}
            placeholder="Allergies, bedtime routines, pets at home, or language preferences..."
            value={form.special_notes}
            onChange={(e) => updateField('special_notes', e.target.value)}
          />
        </form>
      )}
    </Modal>
  );
}
