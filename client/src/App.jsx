import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  SelectField,
  TextAreaField,
  TextField,
  Toast,
} from './components/ui';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted,active', label: 'Accepted / Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled,reported', label: 'Cancelled / Reported' },
];

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'reported', label: 'Reported' },
];

const CATEGORY_OPTIONS = [
  'Childcare',
  'Elder Support',
  'Home Help',
  'Errands',
  'Pet Care',
  'Tutoring',
];

const INITIAL_FORM = {
  title: '',
  family_name: '',
  category: 'Childcare',
  schedule: '',
  location: '',
  summary: '',
};

function LeafIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 19c8 0 14-5.5 14-14-8.5 0-14 6-14 14Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 19c2.5-3.5 5.5-6.5 9-9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 21a1.7 1.7 0 0 0 3 0"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3 5 6v6c0 4.5 3 8 7 9 4-1 7-4.5 7-9V6l-7-3Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const [requests, setRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [health, setHealth] = useState({ database: 'checking' });
  const [activeFilter, setActiveFilter] = useState('all');
  const [showNotifs, setShowNotifs] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }

  async function loadAll(filterKey = activeFilter) {
    try {
      setLoading(true);
      setError('');
      const [healthRes, reqRes, notifRes] = await Promise.all([
        fetch(`${API_BASE}/health`),
        fetch(`${API_BASE}/requests?status=${encodeURIComponent(filterKey)}`),
        fetch(`${API_BASE}/notifications`),
      ]);

      if (!healthRes.ok || !reqRes.ok || !notifRes.ok) {
        throw new Error('Could not reach the LeafCare server.');
      }

      const [healthData, reqData, notifData] = await Promise.all([
        healthRes.json(),
        reqRes.json(),
        notifRes.json(),
      ]);

      setHealth(healthData);
      setRequests(reqData);
      setNotifications(notifData);
    } catch (err) {
      setHealth({ database: 'disconnected' });
      setError(err.message || 'Unable to connect to the backend API.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(activeFilter);
  }, [activeFilter]);

  async function handleToggleNotifs() {
    const next = !showNotifs;
    setShowNotifs(next);
    if (next && unreadCount > 0) {
      try {
        await fetch(`${API_BASE}/notifications/read`, { method: 'POST' });
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      } catch {
        // Leave unread state unchanged if offline
      }
    }
  }

  function validateForm() {
    const next = {};
    if (form.title.trim().length < 4) next.title = 'Please enter a short, clear title.';
    if (!form.family_name.trim()) next.family_name = 'Family name is required.';
    if (!form.schedule.trim()) next.schedule = 'Add a preferred day or time.';
    if (!form.location.trim()) next.location = 'Add a neighborhood or street.';
    if (form.summary.trim().length < 10) next.summary = 'Share a few helpful details (at least 10 characters).';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error || 'Could not save your request.');
      }

      setForm(INITIAL_FORM);
      setFieldErrors({});
      setCreateOpen(false);
      showToast('Request posted for nearby families.');
      loadAll(activeFilter);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id, newStatus) {
    try {
      setUpdatingStatus(true);
      const res = await fetch(`${API_BASE}/requests/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Unable to update status.');
      const updated = await res.json();
      setSelectedRequest((prev) => (prev?.id === id ? updated : prev));
      showToast(`Status updated to ${newStatus}.`);
      loadAll(activeFilter);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleDelete(id) {
    try {
      setUpdatingStatus(true);
      const res = await fetch(`${API_BASE}/requests/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Unable to remove request.');
      setSelectedRequest(null);
      showToast('Request removed.');
      loadAll(activeFilter);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div>
      {/* Sticky lightly tinted cream navigation bar */}
      <header className="top-nav">
        <div className="top-nav-inner">
          <div className="brand">
            <div className="leaf-logo">
              <LeafIcon />
            </div>
            <div>
              <div className="brand-name">LeafCare</div>
              <div className="brand-sub">Neighborhood family support</div>
            </div>
          </div>

          <div className="nav-right">
            <div className="db-pill" title="Backend database connection status">
              <span
                className={`db-dot ${health.database === 'connected' ? 'connected' : ''}`}
              />
              <span className="db-pill-label">
                {health.database === 'connected' ? 'DB connected' : 'Offline'}
              </span>
            </div>

            <button
              type="button"
              className="bell-btn"
              onClick={handleToggleNotifs}
              aria-label="Notifications"
            >
              <BellIcon />
              {unreadCount > 0 && <span className="bell-badge" />}
            </button>

            {showNotifs && (
              <div className="notif-panel" role="region" aria-label="Notifications">
                <h3>Notifications</h3>
                {notifications.length === 0 ? (
                  <p className="brand-sub">No recent updates.</p>
                ) : (
                  notifications.slice(0, 4).map((n) => (
                    <div key={n.id} className={`notif-item ${n.status}`}>
                      <strong>{n.title}</strong>
                      <span>{n.message}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <div>
            <h1>Welcome to LeafCare</h1>
            <p>
              A warm, welcoming space for families to coordinate everyday help—
              designed smoothly for phones, tablets, and computers.
            </p>
          </div>
          <Button
            variant="primary"
            size="md"
            fullWidth
            onClick={() => {
              setFieldErrors({});
              setCreateOpen(true);
            }}
          >
            + New request
          </Button>
        </section>

        {/* Soft cream safety notice */}
        <aside className="safety-notice">
          <div className="safety-icon">
            <ShieldIcon />
          </div>
          <div>
            <strong>Safety reminder for families</strong>
            <p>
              Joining the platform does not equal a background check. Please
              verify references, meet in a comfortable setting first, and trust
              your instincts before confirming support.
            </p>
          </div>
        </aside>

        <div className="filters" role="tablist" aria-label="Filter requests by status">
          {FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              role="tab"
              aria-selected={activeFilter === filter.key}
              className={`filter-chip ${activeFilter === filter.key ? 'active' : ''}`}
              onClick={() => setActiveFilter(filter.key)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSkeleton count={4} />
        ) : error ? (
          <ErrorState
            message={error}
            action={
              <Button variant="secondary" onClick={() => loadAll(activeFilter)}>
                Try again
              </Button>
            }
          />
        ) : requests.length === 0 ? (
          <EmptyState
            title="No requests in this view"
            message="Try switching to another filter or post a new request so nearby families can help."
            action={
              activeFilter !== 'all' ? (
                <Button variant="secondary" onClick={() => setActiveFilter('all')}>
                  Show all requests
                </Button>
              ) : (
                <Button variant="primary" onClick={() => setCreateOpen(true)}>
                  Post first request
                </Button>
              )
            }
          />
        ) : (
          <section className="request-grid">
            {requests.map((request) => (
              <Card
                key={request.id}
                status={request.status}
                interactive
                onClick={() => setSelectedRequest(request)}
              >
                <div className="card-top">
                  <div className="badge-row">
                    <span className={`status-badge ${request.status}`}>
                      {request.status}
                    </span>
                    <span className="category-tag">{request.category}</span>
                  </div>
                </div>
                <h3 className="card-title">{request.title}</h3>
                <p className="card-summary">{request.summary}</p>
                <div className="meta-row">
                  <span>{request.family_name}</span>
                  <span>{request.schedule}</span>
                  <span>{request.location}</span>
                </div>
              </Card>
            ))}
          </section>
        )}
      </main>

      {/* New Request Modal / Bottom Sheet */}
      <Modal
        open={createOpen}
        title="Post a new request"
        subtitle="Share what kind of everyday support would help your family."
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button
              variant="secondary"
              type="button"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="new-request-form"
              isLoading={submitting}
            >
              Save request
            </Button>
          </>
        }
      >
        <form id="new-request-form" className="ui-form-grid" onSubmit={handleSubmit} noValidate>
          <TextField
            id="req-title"
            label="Request title"
            placeholder="e.g. Afternoon story time"
            value={form.title}
            error={fieldErrors.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <TextField
            id="req-family"
            label="Family name"
            placeholder="e.g. The Rao Family"
            value={form.family_name}
            error={fieldErrors.family_name}
            onChange={(e) => setForm({ ...form, family_name: e.target.value })}
          />
          <SelectField
            id="req-category"
            label="Category"
            options={CATEGORY_OPTIONS}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <TextField
            id="req-schedule"
            label="Schedule"
            placeholder="e.g. Thu, 4:00 PM – 6:00 PM"
            value={form.schedule}
            error={fieldErrors.schedule}
            onChange={(e) => setForm({ ...form, schedule: e.target.value })}
          />
          <TextField
            id="req-location"
            label="Neighborhood"
            full
            placeholder="e.g. Maple Street"
            hint="Avoid posting your exact house number publicly."
            value={form.location}
            error={fieldErrors.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <TextAreaField
            id="req-summary"
            label="Helpful details"
            placeholder="Share a friendly note about what is needed..."
            value={form.summary}
            error={fieldErrors.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
          />
        </form>
      </Modal>

      {/* Request Details Modal / Bottom Sheet */}
      <Modal
        open={Boolean(selectedRequest)}
        title={selectedRequest?.title || 'Request details'}
        subtitle={selectedRequest ? `${selectedRequest.category} · ${selectedRequest.family_name}` : ''}
        onClose={() => setSelectedRequest(null)}
        footer={
          selectedRequest && (
            <>
              <Button
                variant="danger"
                size="sm"
                isLoading={updatingStatus}
                onClick={() => handleDelete(selectedRequest.id)}
              >
                Delete
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelectedRequest(null)}
              >
                Close
              </Button>
            </>
          )
        }
      >
        {selectedRequest && (
          <>
            <span className={`status-badge ${selectedRequest.status}`}>
              {selectedRequest.status}
            </span>
            <p className="card-summary" style={{ marginTop: 12 }}>
              {selectedRequest.summary}
            </p>
            <div className="detail-grid">
              <div className="detail-item">
                <span>Family</span>
                <strong>{selectedRequest.family_name}</strong>
              </div>
              <div className="detail-item">
                <span>Schedule</span>
                <strong>{selectedRequest.schedule}</strong>
              </div>
              <div className="detail-item">
                <span>Area</span>
                <strong>{selectedRequest.location}</strong>
              </div>
            </div>
            <SelectField
              id="detail-status"
              label="Update status"
              options={STATUS_OPTIONS}
              value={selectedRequest.status}
              disabled={updatingStatus}
              onChange={(e) => handleStatusChange(selectedRequest.id, e.target.value)}
            />
          </>
        )}
      </Modal>

      <Toast
        message={toast?.message}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
