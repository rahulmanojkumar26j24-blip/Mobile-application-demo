import { useEffect, useState } from 'react';
import { Button, Card, EmptyState, ErrorState, LoadingSkeleton } from './ui';

export function CommunityDirectory({ apiBase, refreshKey = 0 }) {
  const [members, setMembers] = useState([]);
  const [neighbourhoods, setNeighbourhoods] = useState([]);
  const [role, setRole] = useState('all');
  const [neighbourhood, setNeighbourhood] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  function clearFilters() {
    setRole('all');
    setNeighbourhood('all');
    setQuery('');
  }

  return (
    <section id="directory" className="page-section">
      <div className="section-heading">
        <span className="eyebrow">Community Directory</span>
        <h2>Meet registered parents & caregivers</h2>
        <p>
          Browse public profiles by neighbourhood, role, or skills. Private contact
          details like email and phone number are always kept hidden.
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
                      <span className="dir-verify-pill">
                        {member.verification_status === 'self-reported'
                          ? 'Not background-checked'
                          : member.verification_status}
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
