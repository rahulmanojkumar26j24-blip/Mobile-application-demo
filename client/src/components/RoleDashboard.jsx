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

  useEffect(() => {
    loadDashboard();
  }, [user.role, token]);

  const roleLabels = {
    parent: {
      eyebrow: 'Protected Parent Area',
      title: `Welcome, ${user.full_name}`,
      subtitle: 'Manage your family support requests and track live status updates.',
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
            <Button variant="primary" size="sm" onClick={onCreateRequest}>
              + Post request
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
          <strong>Safety reminder</strong>
          <p>
            Joining the platform does not equal a background check. Families and
            caregivers should verify references and meet first before confirming support.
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
                    <td><span className={`status-badge ${member.role === 'admin' ? 'completed' : 'active'}`}>{member.role}</span></td>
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
            <div className="dash-stat-card">
              <strong>{user.role === 'parent' ? data.stats.pending : data.stats.open}</strong>
              <span>{user.role === 'parent' ? 'Pending requests' : 'Open opportunities'}</span>
            </div>
            <div className="dash-stat-card">
              <strong>{user.role === 'parent' ? data.stats.active : data.stats.assigned}</strong>
              <span>Accepted / Active</span>
            </div>
            <div className="dash-stat-card">
              <strong>{data.stats.completed}</strong>
              <span>Completed</span>
            </div>
          </div>

          <h2 className="dash-section-title">
            {user.role === 'parent' ? 'Family requests' : 'Available & active care listings'}
          </h2>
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
