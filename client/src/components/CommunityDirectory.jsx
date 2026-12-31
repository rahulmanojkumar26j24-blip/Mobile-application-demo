import { useEffect, useState } from 'react';
import { Button, Card, EmptyState, ErrorState, LoadingSkeleton } from './ui';

export function CommunityDirectory({
  apiBase,
  refreshKey = 0,
  currentUser = null,
  token = '',
  onOpenAuth = null,
  onNotify = null,
  onViewCalendar = null,
  onReportProfile = null,
}) {
  const [members, setMembers] = useState([]);
  const [neighbourhoods, setNeighbourhoods] = useState([]);
  const [connectionsByUserId, setConnectionsByUserId] = useState({});
  const [role, setRole] = useState('all');
  const [neighbourhood, setNeighbourhood] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [actingUserId, setActingUserId] = useState(null);
  const [error, setError] = useState('');

  async function loadConnections() {
    if (!token || !currentUser) {
      setConnectionsByUserId({});
      return;
    }
    try {
      const res = await fetch(`${apiBase}/connections`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const map = {};
      for (const conn of data.connections || []) {
        map[conn.other_user.id] = conn;
      }
      setConnectionsByUserId(map);
    } catch {
      // Non-fatal
    }
  }

  async function loadDirectory() {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (role !== 'all') params.set('role', role);
      if (neighbourhood !== 'all') params.set('neighbourhood', neighbourhood);
      if (query.trim()) params.set('q', query.trim());

      const res = await fetch(`${apiBase}/directory?${params.toString()}`);
      if (!res.ok) throw new Error('Could not load the community directory.');
      const data = await res.json();
      setMembers(data.members || []);
      setNeighbourhoods(data.neighbourhoods || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(loadDirectory, 160);
    return () => window.clearTimeout(timer);
  }, [role, neighbourhood, query, refreshKey]);

  useEffect(() => {
    loadConnections();
  }, [token, currentUser?.id, refreshKey]);

  function clearFilters() {
    setRole('all');
    setNeighbourhood('all');
    setQuery('');
  }

  async function handleSendRequest(memberId) {
    try {
      setActingUserId(memberId);
      const res = await fetch(`${apiBase}/connections`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ recipient_id: memberId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(data.error || 'Could not send connection request.', 'error');
        return;
      }
      onNotify?.('Connection request sent.');
      loadConnections();
    } catch {
      onNotify?.('Could not reach the LeafCare server.', 'error');
    } finally {
      setActingUserId(null);
    }
  }

  async function handleRespond(memberId, connId, action) {
    try {
      setActingUserId(memberId);
      const res = await fetch(`${apiBase}/connections/${connId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(data.error || 'Could not update request.', 'error');
        return;
      }
      onNotify?.(action === 'accept' ? 'Connection accepted!' : 'Connection rejected.');
      loadConnections();
    } catch {
      onNotify?.('Could not reach the LeafCare server.', 'error');
    } finally {
      setActingUserId(null);
    }
  }

  async function handleDelete(memberId, connId, label) {
    try {
      setActingUserId(memberId);
      const res = await fetch(`${apiBase}/connections/${connId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(data.error || 'Could not remove connection.', 'error');
        return;
      }
      onNotify?.(label);
      loadConnections();
    } catch {
      onNotify?.('Could not reach the LeafCare server.', 'error');
    } finally {
      setActingUserId(null);
    }
  }

  async function handleBlockUser(member) {
    if (!currentUser || !token) {
      onOpenAuth?.();
      return;
    }
    const res = await fetch(`${apiBase}/blocks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ blocked_id: member.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify?.(data.error || 'Could not block user.', 'error');
      return;
    }
    setMembers((prev) => prev.filter((m) => m.id !== member.id));
    onNotify?.(data.message || `${member.full_name} blocked.`);
  }

  function renderConnectionControls(member) {
    if (!currentUser) {
      return (
        <Button variant="secondary" size="sm" onClick={() => onOpenAuth?.()}>
          Sign in to connect
        </Button>
      );
    }

    if (currentUser.id === member.id) {
      return <span className="dir-self-pill">This is you</span>;
    }

    const conn = connectionsByUserId[member.id];
    const busy = actingUserId === member.id;

    if (!conn) {
      return (
        <Button
          variant="primary"
          size="sm"
          isLoading={busy}
          onClick={() => handleSendRequest(member.id)}
        >
          Connect
        </Button>
      );
    }

    if (conn.status === 'pending' && conn.direction === 'outgoing') {
      return (
        <div className="dir-conn-row">
          <span className="status-badge pending">Request sent</span>
          <Button
            variant="secondary"
            size="sm"
            isLoading={busy}
            onClick={() => handleDelete(member.id, conn.id, 'Connection request cancelled.')}
          >
            Cancel
          </Button>
        </div>
      );
    }

    if (conn.status === 'pending' && conn.direction === 'incoming') {
      return (
        <div className="dir-conn-row">
          <span className="status-badge pending">Needs reply</span>
          <Button
            variant="primary"
            size="sm"
            isLoading={busy}
            onClick={() => handleRespond(member.id, conn.id, 'accept')}
          >
            Accept
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => handleRespond(member.id, conn.id, 'reject')}
          >
            Reject
          </Button>
        </div>
      );
    }

    if (conn.status === 'accepted') {
      return (
        <div className="dir-conn-row">
          <span className="status-badge accepted">Connected</span>
          {member.role === 'caregiver' && onViewCalendar && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onViewCalendar(member.id)}
            >
              View calendar
            </Button>
          )}
          <Button
            variant="danger"
            size="sm"
            isLoading={busy}
            onClick={() => handleDelete(member.id, conn.id, 'Connection removed.')}
          >
            Remove
          </Button>
        </div>
      );
    }

    return (
      <div className="dir-conn-row">
        <span className="status-badge cancelled">Declined</span>
        <Button
          variant="secondary"
          size="sm"
          isLoading={busy}
          onClick={() => handleSendRequest(member.id)}
        >
          Connect again
        </Button>
      </div>
    );
  }

  return (
    <section id="directory" className="page-section">
      <div className="section-heading">
        <span className="eyebrow">Community Directory</span>
        <h2>Meet registered parents & caregivers</h2>
        <p>
          Browse public profiles by neighbourhood, role, or skills, and send
          connection requests. Private email and phone details stay hidden.
        </p>
      </div>

      <div className="dir-toolbar">
        <input
          type="search"
          className="ui-input dir-search"
          placeholder="Search name, neighbourhood, skills, or availability..."
          aria-label="Search community directory"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="dir-controls">
          <div className="dir-role-chips" role="tablist" aria-label="Filter by role">
            {[
              { key: 'all', label: 'All' },
              { key: 'parent', label: 'Parents' },
              { key: 'caregiver', label: 'Caregivers' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={role === item.key}
                className={`filter-chip ${role === item.key ? 'active' : ''}`}
                onClick={() => setRole(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <select
            className="ui-input dir-hood-select"
            aria-label="Filter by neighbourhood"
            value={neighbourhood}
            onChange={(e) => setNeighbourhood(e.target.value)}
          >
            <option value="all">All neighbourhoods</option>
            {neighbourhoods.map((hood) => (
              <option key={hood} value={hood}>
                {hood}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton count={3} />
      ) : error ? (
        <ErrorState
          message={error}
          action={
            <Button variant="secondary" onClick={loadDirectory}>
              Try again
            </Button>
          }
        />
      ) : members.length === 0 ? (
        <EmptyState
          title="No members match your search"
          message="Try a broader search term or reset your role and neighbourhood filters."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className="directory-grid">
          {members.map((member) => {
            const initials = (member.full_name || 'LC')
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0].toUpperCase())
              .join('');

            return (
              <Card key={member.id} interactive>
                <div className="dir-card-head">
                  <div className="dir-avatar">
                    {member.photo_data ? (
                      <img src={member.photo_data} alt={member.full_name} />
                    ) : (
                      <span>{initials}</span>
                    )}
                  </div>
                  <div className="dir-identity">
                    <h3 className="card-title">{member.full_name}</h3>
                    <div className="dir-badges">
                      <span
                        className={`status-badge ${member.role === 'caregiver' ? 'active' : 'completed'}`}
                      >
                        {member.role}
                      </span>
                      {member.review_count > 0 && (
                        <span className="rating-pill" title={`${member.review_count} reviews`}>
                          ★ {Number(member.average_rating).toFixed(1)} ({member.review_count})
                        </span>
                      )}
                      <span
                        className={`dir-verify-pill ${
                          member.verification_status === 'verified' ? 'verify-badge--verified' : ''
                        }`}
                      >
                        {member.verification_status === 'verified'
                          ? '✓ Verified'
                          : member.verification_status === 'pending'
                            ? 'Pending check'
                            : 'Not background-checked'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="dir-hood">{member.neighbourhood}</div>

                {member.bio && <p className="dir-bio">{member.bio}</p>}

                <div className="dir-meta">
                  {member.experience && (
                    <div>
                      <span>Experience</span>
                      <strong>{member.experience}</strong>
                    </div>
                  )}
                  {member.availability && (
                    <div>
                      <span>Availability</span>
                      <strong>{member.availability}</strong>
                    </div>
                  )}
                  {member.skills && (
                    <div>
                      <span>Skills</span>
                      <strong>{member.skills}</strong>
                    </div>
                  )}
                </div>

                <div className="dir-actions">{renderConnectionControls(member)}</div>

                {currentUser && currentUser.id !== member.id && (
                  <div className="dir-safety-row">
                    <button
                      type="button"
                      className="dir-safety-link"
                      onClick={() =>
                        onReportProfile?.({
                          type: 'profile',
                          id: member.id,
                          label: member.full_name,
                        })
                      }
                    >
                      Report profile
                    </button>
                    <button
                      type="button"
                      className="dir-safety-link danger"
                      onClick={() => handleBlockUser(member)}
                    >
                      Block
                    </button>
                  </div>
                )}

                <div className="dir-privacy-note">
                  Contact details hidden for privacy
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
