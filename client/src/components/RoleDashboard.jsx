import { useEffect, useState } from 'react';
import { Button, Card, ErrorState, LoadingSkeleton } from './ui';

export function RoleDashboard({
  user,
  token,
  apiBase,
  onLogout,
  onBackHome,
  onCreateRequest,
  onSelectRequest,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actingOfferId, setActingOfferId] = useState(null);

  async function loadDashboard() {
    try {
      setLoading(true);
      setError('');
      const res = await fetch(`${apiBase}/dashboard/${user.role}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'Could not load your dashboard.');
      }
      setData(payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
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
  }, [user.role, token]);

  const roleLabels = {
    parent: {
      eyebrow: 'Protected Parent Dashboard',
      title: `Welcome back, ${user.full_name}`,
      subtitle: `${user.neighbourhood} · Track your childcare exchanges, caregiver offers, and recent updates.`,
    },
    caregiver: {
      eyebrow: 'Protected Caregiver Area',
      title: `Hello, ${user.full_name}`,
      subtitle: 'Browse open family requests and keep track of your active care matches.',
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
          <div className="dash-stats">
            <div className="dash-stat-card">
              <strong>{data.stats.parents}</strong>
              <span>Parents</span>
            </div>
            <div className="dash-stat-card">
              <strong>{data.stats.caregivers}</strong>
              <span>Caregivers</span>
            </div>
            <div className="dash-stat-card">
              <strong>{data.stats.admins}</strong>
              <span>Admins</span>
            </div>
            <div className="dash-stat-card alert">
              <strong>{data.stats.reported}</strong>
              <span>Reported posts</span>
            </div>
          </div>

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
          <div className="dash-stats">
            <div className="dash-stat-card stat-pending">
              <strong>{data.stats.open}</strong>
              <span>Open opportunities</span>
            </div>
            <div className="dash-stat-card stat-active">
              <strong>{data.stats.assigned}</strong>
              <span>Accepted / Active</span>
            </div>
            <div className="dash-stat-card stat-completed">
              <strong>{data.stats.completed}</strong>
              <span>Completed</span>
            </div>
          </div>

          <h2 className="dash-section-title">Available & active care listings</h2>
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
                  <span>{req.family_name}</span>
                  <span>{req.schedule}</span>
                  <span>{req.location}</span>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
