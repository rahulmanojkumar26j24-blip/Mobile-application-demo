import { useState } from 'react';
import { Button, Modal, SelectField, TextAreaField } from './ui';

const REASONS = [
  'Suspicious or misleading profile',
  'Unsafe childcare request details',
  'Inappropriate messages or conduct',
  'Privacy concern (shared personal info)',
  'Spam or duplicate listing',
  'Other safety concern',
];

export function ReportModal({
  open,
  target = null, // { type: 'profile' | 'request', id, label }
  token,
  apiBase,
  onClose,
  onReported,
}) {
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!target) return;
    setError('');
    try {
      setSubmitting(true);
      const res = await fetch(`${apiBase}/reports`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          target_type: target.type,
          target_id: target.id,
          reason,
          details,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not submit report.');
        return;
      }
      setDetails('');
      onReported?.(data.message || 'Report submitted for review.');
      onClose?.();
    } catch {
      setError('Could not reach the LeafCare server.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={`Report ${target?.type === 'profile' ? 'profile' : 'request'}`}
      subtitle={target?.label || ''}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            type="submit"
            form="report-form"
            isLoading={submitting}
          >
            Submit report
          </Button>
        </>
      }
    >
      {error && (
        <div className="reg-alert" role="alert">
          {error}
        </div>
      )}
      <form id="report-form" className="ui-form-grid" onSubmit={handleSubmit}>
        <SelectField
          id="rep-reason"
          label="Reason"
          full
          options={REASONS}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <TextAreaField
          id="rep-details"
          label="Helpful details (optional)"
          rows={3}
          placeholder="Describe what seemed unsafe or suspicious so administrators can review quickly..."
          value={details}
          onChange={(e) => setDetails(e.target.value)}
        />
        <div className="ui-field--full reg-safety-box">
          Reports are confidential and reviewed by LeafCare administrators.
        </div>
      </form>
    </Modal>
  );
}
