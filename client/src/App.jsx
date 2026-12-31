import { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted,active', label: 'Accepted / Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled,reported', label: 'Cancelled / Reported' },
];

const STATUS_OPTIONS = [
  'pending',
  'accepted',
  'active',
  'completed',
  'cancelled',
  'reported',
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
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function loadAll(filterKey = activeFilter) {
    try {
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
      await fetch(`${API_BASE}/notifications/read`, { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    }
  }

  async function handleStatusChange(id, newStatus) {
    const res = await fetch(`${API_BASE}/requests/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    });
    if (res.ok) {
      loadAll(activeFilter);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const res = await fetch(`${API_BASE}/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      setError(payload.error || 'Please fill in all fields.');
      return;
    }

    setForm(INITIAL_FORM);
    setShowForm(false);
    loadAll(activeFilter);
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
              {health.database === 'connected' ? 'DB connected' : 'Offline'}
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
              <div className="notif-panel">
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
              A warm, welcoming space for families to coordinate everyday help,
              connected live to your SQLite database.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowForm((open) => !open)}
          >
            {showForm ? 'Close form' : '+ New request'}
          </button>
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

        {error && <div className="error-banner">{error}</div>}

        {showForm && (
          <form className="form-card" onSubmit={handleSubmit}>
            <h3>Post a new family request</h3>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="title">Title</label>
                <input
                  id="title"
                  required
                  placeholder="e.g. Afternoon story time"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label htmlFor="family_name">Family name</label>
                <input
                  id="family_name"
                  required
                  placeholder="e.g. The Rao Family"
                  value={form.family_name}
                  onChange={(e) =>
                    setForm({ ...form, family_name: e.target.value })
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="category">Category</label>
                <input
                  id="category"
                  required
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="schedule">Schedule</label>
                <input
                  id="schedule"
                  required
                  placeholder="e.g. Thu, 4:00 PM – 6:00 PM"
                  value={form.schedule}
                  onChange={(e) =>
                    setForm({ ...form, schedule: e.target.value })
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="location">Neighborhood</label>
                <input
                  id="location"
                  required
                  placeholder="e.g. Maple Street"
                  value={form.location}
                  onChange={(e) =>
                    setForm({ ...form, location: e.target.value })
                  }
                />
              </div>
              <div className="form-field full">
                <label htmlFor="summary">Short note</label>
                <textarea
                  id="summary"
                  rows="2"
                  required
                  placeholder="Share helpful details for neighbors..."
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                />
              </div>
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save request
              </button>
            </div>
          </form>
        )}

        <div className="filters">
          {FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              className={`filter-chip ${activeFilter === filter.key ? 'active' : ''}`}
              onClick={() => setActiveFilter(filter.key)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="empty-state">Loading requests...</div>
        ) : requests.length === 0 ? (
          <div className="empty-state">No requests match this filter yet.</div>
        ) : (
          <section className="request-list">
            {requests.map((request) => (
              <article
                key={request.id}
                className="request-card"
                data-status={request.status}
              >
                <div className="status-strip" />
                <div className="card-body">
                  <div className="card-top">
                    <div className="badge-row">
                      <span className={`status-badge ${request.status}`}>
                        {request.status}
                      </span>
                      <span className="category-tag">{request.category}</span>
                    </div>
                    <select
                      className="status-select"
                      value={request.status}
                      aria-label={`Change status for ${request.title}`}
                      onChange={(e) =>
                        handleStatusChange(request.id, e.target.value)
                      }
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                  <h3>{request.title}</h3>
                  <p>{request.summary}</p>
                  <div className="meta-row">
                    <span>{request.family_name}</span>
                    <span>{request.schedule}</span>
                    <span>{request.location}</span>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
