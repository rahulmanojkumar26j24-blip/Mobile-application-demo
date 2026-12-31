import { useEffect, useState } from 'react';
import { AvailabilityCalendar } from './AvailabilityCalendar.jsx';
import { Button, Card, ErrorState, LoadingSkeleton, Modal, TextField } from './ui';

export function RoleDashboard({
  user,
  token,
  apiBase,
  onLogout,
  onBackHome,
  onEditProfile,
  onCreateRequest,
  onSelectRequest,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actingOfferId, setActingOfferId] = useState(null);
  const [availOpen, setAvailOpen] = useState(false);
  const [availForm, setAvailForm] = useState({
    day_label: '',
    time_slot: '',
    neighbourhood: user.neighbourhood || '',
    note: '',
  });
  const [availSaving, setAvailSaving] = useState(false);
  const [availError, setAvailError] = useState('');

  async function handleShareAvailability(event) {
    event.preventDefault();
    setAvailError('');
    try {
      setAvailSaving(true);
      const res = await fetch(`${apiBase}/caregiver/availability`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(availForm),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAvailError(payload.error || 'Could not save availability.');
        return;
      }
      setAvailForm({
        day_label: '',
        time_slot: '',
        neighbourhood: user.neighbourhood || '',
        note: '',
      });
      setAvailOpen(false);
      loadDashboard();
    } catch {
      setAvailError('Could not reach the LeafCare server.');
    } finally {
      setAvailSaving(false);
    }
  }

  async function loadDashboard({ silent = false } = {}) {
    try {
      if (!silent) {
        setLoading(true);
        setError('');
      }
      const res = await fetch(`${apiBase}/dashboard/${user.role}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Could not load your dashboard.');
      }
      setData(payload);
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }

  async function handleOfferDecision(offerId, status) {
    try {
      setActingOfferId(offerId);
      const res = await fetch(`${apiBase}/offers/${offerId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error || 'Could not update offer.');
      }
      loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setActingOfferId(null);
    }
  }

  useEffect(() => {
    loadDashboard();
    // Keep parent and caregiver dashboards automatically in sync
    const intervalId = window.setInterval(() => {
      loadDashboard({ silent: true });
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [user.role, token]);

  const roleLabels = {
    parent: {
      eyebrow: 'Protected Parent Dashboard',
      title: `Welcome back, ${user.full_name}`,
      subtitle: `${user.neighbourhood} · Track your childcare exchanges, caregiver offers, and recent updates.`,
    },
    caregiver: {
      eyebrow: 'Protected Caregiver Dashboard',
      title: `Hello, ${user.full_name}`,
      subtitle: `${user.neighbourhood} · View open parent requests, offers, your calendar preview, and recent activity.`,
    },
    admin: {
      eyebrow: 'Protected Administration Area',
      title: 'LeafCare Admin Overview',
      subtitle: 'Monitor registered families, caregivers, and reported community posts.',
    },
  };

  const heading = roleLabels[user.role] || roleLabels.parent;

  return (
    <section className="container dashboard-view">
      <div className="dashboard-header">
        <div>
          <span className="eyebrow">{heading.eyebrow}</span>
          <h1>{heading.title}</h1>
          <p className="hero-sub">{heading.subtitle}</p>
        </div>
        <div className="dashboard-actions">
          {user.role === 'parent' && (
            <Button variant="primary" size="md" onClick={onCreateRequest}>
              + Post a new request
            </Button>
          )}
          {user.role === 'caregiver' && (
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                setAvailError('');
                setAvailOpen(true);
              }}
            >
              + Share availability
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onEditProfile}>
            Edit profile
          </Button>
          <Button variant="secondary" size="sm" onClick={onBackHome}>
            Public site
          </Button>
          <Button variant="danger" size="sm" onClick={onLogout}>
            Log out
          </Button>
        </div>
      </div>

      <aside className="safety-notice">
        <div>
          <strong>Safety reminder for families</strong>
          <p>
            Joining the platform does not equal a background check. Always verify
            references and meet first before confirming support.
          </p>
        </div>
      </aside>

      {loading ? (
        <LoadingSkeleton count={3} />
      ) : error ? (
        <ErrorState
          message={error}
          action={
            <Button variant="secondary" onClick={loadDashboard}>
              Try again
            </Button>
          }
        />
      ) : user.role === 'parent' ? (
        <>
          {/* Clear 5-stat overview of childcare exchanges */}
          <div className="dash-stats dash-stats--five">
            <div className="dash-stat-card">
              <strong>{data.stats.total}</strong>
              <span>Total exchanges</span>
            </div>
            <div className="dash-stat-card stat-pending">
              <strong>{data.stats.pending}</strong>
              <span>Pending</span>
            </div>
            <div className="dash-stat-card stat-accepted">
              <strong>{data.stats.accepted}</strong>
              <span>Accepted</span>
            </div>
            <div className="dash-stat-card stat-active">
              <strong>{data.stats.active}</strong>
              <span>Active</span>
            </div>
            <div className="dash-stat-card stat-completed">
              <strong>{data.stats.completed}</strong>
              <span>Completed</span>
            </div>
          </div>

          <div className="parent-layout">
            {/* Main column: New offers + Exchanges */}
            <div className="parent-main">
              <div className="dash-section-header">
                <h2 className="dash-section-title" style={{ marginBottom: 0 }}>
                  New offers from caregivers
                </h2>
                <span className="category-tag">
                  {data.offers.filter((o) => o.status === 'new').length} awaiting reply
                </span>
              </div>

              <div className="offers-list">
                {data.offers.length === 0 ? (
                  <p className="brand-sub">No caregiver offers yet.</p>
                ) : (
                  data.offers.map((offer) => (
                    <Card
                      key={offer.id}
                      status={
                        offer.status === 'accepted'
                          ? 'accepted'
                          : offer.status === 'declined'
                            ? 'cancelled'
                            : 'pending'
                      }
                    >
                      <div className="card-top">
                        <div className="badge-row">
                          <span
                            className={`status-badge ${
                              offer.status === 'accepted'
                                ? 'accepted'
                                : offer.status === 'declined'
                                  ? 'cancelled'
                                  : 'pending'
                            }`}
                          >
                            {offer.status === 'new' ? 'New offer' : offer.status}
                          </span>
                          <span className="category-tag">{offer.neighbourhood}</span>
                        </div>
                        <span className="category-tag">{offer.availability}</span>
                      </div>
                      <h3 className="card-title">{offer.caregiver_name}</h3>
                      <p className="offer-request-ref">For: {offer.request_title}</p>
                      <p className="card-summary">{offer.message}</p>
                      {offer.status === 'new' && (
                        <div className="offer-actions">
                          <Button
                            variant="primary"
                            size="sm"
                            isLoading={actingOfferId === offer.id}
                            onClick={() => handleOfferDecision(offer.id, 'accepted')}
                          >
                            Accept offer
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={actingOfferId === offer.id}
                            onClick={() => handleOfferDecision(offer.id, 'declined')}
                          >
                            Decline
                          </Button>
                        </div>
                      )}
                    </Card>
                  ))
                )}
              </div>

              <div className="dash-section-header" style={{ marginTop: 28 }}>
                <h2 className="dash-section-title" style={{ marginBottom: 0 }}>
                  Your childcare exchanges
                </h2>
                <Button variant="ghost" size="sm" onClick={onCreateRequest}>
                  + New request
                </Button>
              </div>
              <div className="request-grid">
                {data.requests.map((req) => (
                  <Card
                    key={req.id}
                    status={req.status}
                    interactive
                    onClick={() => onSelectRequest(req)}
                  >
                    <div className="card-top">
                      <span className={`status-badge ${req.status}`}>{req.status}</span>
                      <span className="category-tag">{req.category}</span>
                    </div>
                    <h3 className="card-title">{req.title}</h3>
                    <p className="card-summary">{req.summary}</p>
                    <div className="meta-row">
                      <span>{req.schedule}</span>
                      <span>{req.location}</span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>

            {/* Sidebar column: Recent updates & Notifications */}
            <aside className="parent-side">
              <div className="side-panel">
                <h3>Recent updates</h3>
                {data.recentUpdates.length === 0 ? (
                  <p className="brand-sub">No recent updates yet.</p>
                ) : (
                  <div className="update-list">
                    {data.recentUpdates.map((item) => (
                      <div key={item.id} className={`update-item ${item.status}`}>
                        <strong>{item.title}</strong>
                        <span>{item.message}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="side-panel">
                <div className="side-panel__head">
                  <h3>Notifications</h3>
                  <span className="unread-pill">
                    {data.notifications.filter((n) => !n.is_read).length} new
                  </span>
                </div>
                {data.notifications.length === 0 ? (
                  <p className="brand-sub">You are all caught up.</p>
                ) : (
                  <div className="update-list">
                    {data.notifications.map((notif) => (
                      <div key={notif.id} className={`update-item ${notif.status}`}>
                        <div className="notif-title-row">
                          <strong>{notif.title}</strong>
                          {!notif.is_read && <span className="inline-dot" aria-label="Unread" />}
                        </div>
                        <span>{notif.message}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        </>
      ) : user.role === 'admin' ? (
        <>
          {/* Live 8-card overview */}
          <div className="dash-stats admin-stats-grid">
            <div className="dash-stat-card">
              <strong>{data.stats.totalUsers}</strong>
              <span>Total users</span>
            </div>
            <div className="dash-stat-card stat-active">
              <strong>{data.stats.parents}</strong>
              <span>Parents</span>
            </div>
            <div className="dash-stat-card stat-pending">
              <strong>{data.stats.caregivers}</strong>
              <span>Caregivers</span>
            </div>
            <div className="dash-stat-card">
              <strong>{data.stats.totalRequests}</strong>
              <span>Total requests</span>
            </div>
            <div className="dash-stat-card stat-pending">
              <strong>{data.stats.pending}</strong>
              <span>Pending items</span>
            </div>
            <div className="dash-stat-card stat-active">
              <strong>{data.stats.active}</strong>
              <span>Active exchanges</span>
            </div>
            <div className="dash-stat-card stat-completed">
              <strong>{data.stats.completed}</strong>
              <span>Completed</span>
            </div>
            <div className="dash-stat-card alert">
              <strong>{data.stats.reported}</strong>
              <span>Reports</span>
            </div>
          </div>

          {/* Simple Activity Charts */}
          {data.charts && (
            <div className="admin-charts-grid">
              <div className="chart-card">
                <div className="chart-card__head">
                  <h3>Exchange status breakdown</h3>
                  <span className="category-tag">{data.stats.totalRequests} total</span>
                </div>
                <div className="bar-chart">
                  {(() => {
                    const maxVal = Math.max(
                      1,
                      ...data.charts.statusBreakdown.map((item) => item.count)
                    );
                    return data.charts.statusBreakdown.map((item) => (
                      <div key={item.key} className="bar-row">
                        <span className="bar-label">{item.label}</span>
                        <div className="bar-track" aria-hidden="true">
                          <div
                            className="bar-fill"
                            style={{
                              width: `${(item.count / maxVal) * 100}%`,
                              background: item.color,
                            }}
                          />
                        </div>
                        <strong className="bar-value">{item.count}</strong>
                      </div>
                    ));
                  })()}
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-card__head">
                  <h3>Platform activity</h3>
                  <span className="category-tag">Live counts</span>
                </div>
                <div className="vbar-chart">
                  {(() => {
                    const maxVal = Math.max(
                      1,
                      ...data.charts.activitySummary.map((item) => item.count)
                    );
                    return data.charts.activitySummary.map((item) => (
                      <div key={item.key} className="vbar-col">
                        <span className="vbar-val">{item.count}</span>
                        <div className="vbar-track" aria-hidden="true">
                          <div
                            className="vbar-fill"
                            style={{
                              height: `${Math.max(8, (item.count / maxVal) * 100)}%`,
                              background: item.color,
                            }}
                          />
                        </div>
                        <span className="vbar-label">{item.label}</span>
                      </div>
                    ));
                  })()}
                </div>
              </div>

              <div className="chart-card admin-charts-span">
                <div className="chart-card__head">
                  <h3>Community role mix</h3>
                  <span className="category-tag">{data.stats.totalUsers} accounts</span>
                </div>
                <div className="seg-bar" aria-label="Role distribution">
                  {data.charts.roleBreakdown.map((role) => {
                    const pct = data.stats.totalUsers
                      ? (role.count / data.stats.totalUsers) * 100
                      : 0;
                    if (pct <= 0) return null;
                    return (
                      <div
                        key={role.key}
                        className="seg-bar__slice"
                        style={{ width: `${pct}%`, background: role.color }}
                        title={`${role.label}: ${role.count}`}
                      />
                    );
                  })}
                </div>
                <div className="seg-legend">
                  {data.charts.roleBreakdown.map((role) => (
                    <span key={role.key} className="seg-legend__item">
                      <span className="seg-dot" style={{ background: role.color }} />
                      {role.label}: <strong>{role.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          <h2 className="dash-section-title">Reported items needing review</h2>
          <div className="request-grid" style={{ marginBottom: 28 }}>
            {data.reportedRequests.length === 0 ? (
              <p className="brand-sub">No reported posts right now.</p>
            ) : (
              data.reportedRequests.map((req) => (
                <Card
                  key={req.id}
                  status={req.status}
                  interactive
                  onClick={() => onSelectRequest(req)}
                >
                  <div className="card-top">
                    <span className={`status-badge ${req.status}`}>{req.status}</span>
                    <span className="category-tag">{req.category}</span>
                  </div>
                  <h3 className="card-title">{req.title}</h3>
                  <p className="card-summary">{req.summary}</p>
                </Card>
              ))
            )}
          </div>

          <h2 className="dash-section-title">Registered members ({data.members.length})</h2>
          <div className="members-table-wrap">
            <table className="members-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Email</th>
                  <th>Neighbourhood</th>
                </tr>
              </thead>
              <tbody>
                {data.members.map((member) => (
                  <tr key={member.id}>
                    <td><strong>{member.full_name}</strong></td>
                    <td>
                      <span className={`status-badge ${member.role === 'admin' ? 'completed' : 'active'}`}>
                        {member.role}
                      </span>
                    </td>
                    <td>{member.email}</td>
                    <td>{member.neighbourhood}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="dash-stats dash-stats--five">
            <div className="dash-stat-card">
              <strong>{data.stats.totalOffers}</strong>
              <span>Total offers</span>
            </div>
            <div className="dash-stat-card stat-pending">
              <strong>{data.stats.openRequests}</strong>
              <span>Open requests</span>
            </div>
            <div className="dash-stat-card stat-pending">
              <strong>{data.stats.pendingReplies}</strong>
              <span>Pending replies</span>
            </div>
            <div className="dash-stat-card stat-active">
              <strong>{data.stats.active}</strong>
              <span>Active exchanges</span>
            </div>
            <div className="dash-stat-card stat-completed">
              <strong>{data.stats.completed}</strong>
              <span>Completed</span>
            </div>
          </div>

          <div className="parent-layout">
            <div className="parent-main">
              <div className="dash-section-header">
                <h2 className="dash-section-title" style={{ marginBottom: 0 }}>
                  Open requests from parents
                </h2>
                <span className="category-tag">
                  {data.openRequests.length} available
                </span>
              </div>
              <div className="request-grid" style={{ marginBottom: 28 }}>
                {data.openRequests.length === 0 ? (
                  <p className="brand-sub">No open requests right now.</p>
                ) : (
                  data.openRequests.map((req) => (
                    <Card
                      key={req.id}
                      status={req.status}
                      interactive
                      onClick={() => onSelectRequest(req)}
                    >
                      <div className="card-top">
                        <span className="status-badge pending">Pending</span>
                        <span className="category-tag">{req.category}</span>
                      </div>
                      <h3 className="card-title">{req.title}</h3>
                      <p className="card-summary">{req.summary}</p>
                      <div className="meta-row">
                        <span>{req.family_name}</span>
                        <span>{req.schedule}</span>
                        <span>{req.location}</span>
                      </div>
                    </Card>
                  ))
                )}
              </div>

              <h2 className="dash-section-title">Active & completed exchanges</h2>
              <div className="request-grid">
                {data.exchanges.map((req) => (
                  <Card
                    key={req.id}
                    status={req.status}
                    interactive
                    onClick={() => onSelectRequest(req)}
                  >
                    <div className="card-top">
                      <span className={`status-badge ${req.status}`}>{req.status}</span>
                      <span className="category-tag">{req.category}</span>
                    </div>
                    <h3 className="card-title">{req.title}</h3>
                    <p className="card-summary">{req.summary}</p>
                    <div className="meta-row">
                      <span>{req.family_name}</span>
                      <span>{req.schedule}</span>
                    </div>
                  </Card>
                ))}
              </div>
            </div>

            <aside className="parent-side">
              <div className="side-panel">
                <div className="side-panel__head">
                  <h3>Calendar preview</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setAvailOpen(true)}
                  >
                    + Add slot
                  </Button>
                </div>
                {data.calendar.length === 0 ? (
                  <p className="brand-sub">Share a time slot so families know when you are free.</p>
                ) : (
                  <div className="calendar-list">
                    {data.calendar.map((slot) => (
                      <div key={slot.id} className="calendar-slot">
                        <span className="calendar-day">{slot.day_label}</span>
                        <strong>{slot.time_slot}</strong>
                        <span className="calendar-meta">
                          {slot.neighbourhood}
                          {slot.note ? ` · ${slot.note}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="side-panel">
                <h3>Recent activity</h3>
                <div className="update-list">
                  {data.recentActivity.map((item) => (
                    <div key={item.id} className={`update-item ${item.status}`}>
                      <strong>{item.title}</strong>
                      <span>{item.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>

          <div style={{ marginTop: 28 }}>
            <AvailabilityCalendar
              caregiverId={user.id}
              apiBase={apiBase}
              token={token}
              defaultNeighbourhood={user.neighbourhood}
            />
          </div>
        </>
      )}

      <Modal
        open={availOpen}
        title="Share your availability"
        subtitle="Let nearby families know when you are free to help."
        onClose={() => setAvailOpen(false)}
        footer={
          <>
            <Button variant="secondary" type="button" onClick={() => setAvailOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="availability-form"
              isLoading={availSaving}
            >
              Share slot
            </Button>
          </>
        }
      >
        {availError && <div className="reg-alert" role="alert">{availError}</div>}
        <form id="availability-form" className="ui-form-grid" onSubmit={handleShareAvailability}>
          <TextField
            id="avail-day"
            label="Day"
            required
            placeholder="e.g. Fri, Jan 3"
            value={availForm.day_label}
            onChange={(e) => setAvailForm({ ...availForm, day_label: e.target.value })}
          />
          <TextField
            id="avail-time"
            label="Time window"
            required
            placeholder="e.g. 4:00 PM – 7:00 PM"
            value={availForm.time_slot}
            onChange={(e) => setAvailForm({ ...availForm, time_slot: e.target.value })}
          />
          <TextField
            id="avail-area"
            label="Neighbourhood"
            full
            required
            value={availForm.neighbourhood}
            onChange={(e) => setAvailForm({ ...availForm, neighbourhood: e.target.value })}
          />
          <TextField
            id="avail-note"
            label="Optional note"
            full
            placeholder="e.g. After-school pickup or elder companionship"
            value={availForm.note}
            onChange={(e) => setAvailForm({ ...availForm, note: e.target.value })}
          />
        </form>
      </Modal>
    </section>
  );
}
