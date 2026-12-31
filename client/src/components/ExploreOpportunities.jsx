import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  TextAreaField,
  TextField,
} from './ui';

const PAGE_SIZE = 4;

const STATUS_FILTERS = [
  { key: 'pending,accepted,active', label: 'Active & Open' },
  { key: 'all', label: 'All statuses' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted,active', label: 'Accepted / Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled,reported', label: 'Cancelled / Reported' },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'date_asc', label: 'Soonest date' },
  { value: 'children_desc', label: 'Most children' },
  { value: 'oldest', label: 'Oldest first' },
];

export function ExploreOpportunities({
  apiBase,
  refreshKey = 0,
  currentUser = null,
  token = '',
  onCreateRequest,
  onSelectRequest,
  onOpenAuth,
  onNotify,
}) {
  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('pending,accepted,active');
  const [location, setLocation] = useState('all');
  const [date, setDate] = useState('');
  const [sort, setSort] = useState('newest');

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  // Respond modal state
  const [respondingTo, setRespondingTo] = useState(null);
  const [availability, setAvailability] = useState('');
  const [message, setMessage] = useState('');
  const [respondError, setRespondError] = useState('');
  const [submittingRespond, setSubmittingRespond] = useState(false);

  async function fetchPage({ offset = 0, append = false } = {}) {
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError('');
      }

      const params = new URLSearchParams({
        status,
        location,
        sort,
        limit: String(PAGE_SIZE),
        offset: String(offset),
      });
      if (query.trim()) params.set('q', query.trim());
      if (date) params.set('date', date);

      const res = await fetch(`${apiBase}/opportunities?${params.toString()}`);
      if (!res.ok) throw new Error('Could not load childcare opportunities.');
      const data = await res.json();

      setItems((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
      setTotal(data.total ?? 0);
      setHasMore(Boolean(data.hasMore));
      if (Array.isArray(data.locations)) setLocations(data.locations);
    } catch (err) {
      setError(err.message || 'Unable to load opportunities right now.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchPage({ offset: 0, append: false });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [query, status, location, date, sort, refreshKey]);

  function clearFilters() {
    setQuery('');
    setStatus('pending,accepted,active');
    setLocation('all');
    setDate('');
    setSort('newest');
  }

  function openRespond(request) {
    if (!currentUser || !token) {
      onNotify?.('Please sign in to respond to a request.', 'error');
      onOpenAuth?.();
      return;
    }
    if (currentUser.id === request.owner_id) {
      onNotify?.('You cannot respond to your own request.', 'error');
      return;
    }
    setRespondingTo(request);
    setAvailability(currentUser.availability || request.schedule || '');
    setMessage('');
    setRespondError('');
  }

  async function handleSubmitRespond(event) {
    event.preventDefault();
    setRespondError('');
    try {
      setSubmittingRespond(true);
      const res = await fetch(`${apiBase}/requests/${respondingTo.id}/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ availability, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRespondError(data.error || 'Could not send your response.');
        return;
      }
      setRespondingTo(null);
      setAvailability('');
      setMessage('');
      onNotify?.('Your offer has been sent to the parent!');
    } catch {
      setRespondError('Could not reach the LeafCare server.');
    } finally {
      setSubmittingRespond(false);
    }
  }

  return (
    <section id="opportunities" className="page-section">
      <div className="section-header-row">
        <div className="section-heading" style={{ marginBottom: 0 }}>
          <span className="eyebrow">Explore Opportunities</span>
          <h2>Active childcare requests from parents</h2>
          <p>
            Search, sort, and filter by date, location, or status. View full details
            or send a friendly response.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={onCreateRequest}>
          + New request
        </Button>
      </div>

      {/* Search, Sort, Date & Location Toolbar */}
      <div className="opp-toolbar">
        <input
          type="search"
          className="ui-input opp-search"
          placeholder="Search title, family, neighbourhood, or age range..."
          aria-label="Search childcare requests"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="ui-input opp-select"
          aria-label="Filter by location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        >
          <option value="all">All locations</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
        <input
          type="date"
          className="ui-input opp-date"
          aria-label="Filter by date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <select
          className="ui-input opp-select"
          aria-label="Sort requests"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Status filter pills */}
      <div className="opp-status-row">
        <div className="filters" role="tablist" aria-label="Filter requests by status" style={{ marginBottom: 0 }}>
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              role="tab"
              aria-selected={status === filter.key}
              className={`filter-chip ${status === filter.key ? 'active' : ''}`}
              onClick={() => setStatus(filter.key)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        {(query || date || location !== 'all' || status !== 'pending,accepted,active') && (
          <button type="button" className="link-btn" onClick={clearFilters}>
            Reset filters
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSkeleton count={4} />
      ) : error ? (
        <ErrorState
          message={error}
          action={
            <Button variant="secondary" onClick={() => fetchPage({ offset: 0, append: false })}>
              Try again
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No opportunities match your filters"
          message="Try clearing your search, date, or location filter to see more family requests."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Show active requests
            </Button>
          }
        />
      ) : (
        <>
          <div className="opp-count-label">
            Showing <strong>{items.length}</strong> of <strong>{total}</strong> requests
          </div>

          <div className="request-grid">
            {items.map((request) => {
              const canRespond =
                !currentUser || currentUser.id !== request.owner_id;
              return (
                <Card key={request.id} status={request.status} interactive>
                  <div className="card-top">
                    <div className="badge-row">
                      <span className={`status-badge ${request.status}`}>
                        {request.status}
                      </span>
                      <span className="category-tag">{request.category}</span>
                    </div>
                    {request.num_children > 0 && (
                      <span className="category-tag">
                        {request.num_children} {request.num_children === 1 ? 'child' : 'children'}
                      </span>
                    )}
                  </div>
                  <h3 className="card-title">{request.title}</h3>
                  <p className="card-summary">{request.summary}</p>
                  <div className="meta-row" style={{ marginBottom: 14 }}>
                    <span>{request.family_name}</span>
                    <span>{request.schedule}</span>
                    <span>{request.location}</span>
                    {request.age_range && <span>{request.age_range}</span>}
                  </div>
                  <div className="opp-card-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onSelectRequest(request)}
                    >
                      View details
                    </Button>
                    {canRespond && request.status !== 'completed' && request.status !== 'cancelled' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => openRespond(request)}
                      >
                        Respond
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {hasMore && (
            <div className="opp-load-more">
              <Button
                variant="secondary"
                size="md"
                isLoading={loadingMore}
                onClick={() => fetchPage({ offset: items.length, append: true })}
              >
                Load more requests
              </Button>
            </div>
          )}
        </>
      )}

      {/* Respond / Send Offer Modal */}
      <Modal
        open={Boolean(respondingTo)}
        title="Respond to request"
        subtitle={respondingTo ? `${respondingTo.title} · ${respondingTo.location}` : ''}
        onClose={() => setRespondingTo(null)}
        footer={
          <>
            <Button variant="secondary" type="button" onClick={() => setRespondingTo(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="respond-offer-form"
              isLoading={submittingRespond}
            >
              Send response
            </Button>
          </>
        }
      >
        {respondError && (
          <div className="reg-alert" role="alert">
            {respondError}
          </div>
        )}
        <form id="respond-offer-form" className="ui-form-grid" onSubmit={handleSubmitRespond}>
          <TextField
            id="resp-availability"
            label="Your availability"
            full
            required
            placeholder="e.g. Available Thu 3:30 PM – 6:00 PM"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
          />
          <TextAreaField
            id="resp-message"
            label="Short note to the parent"
            rows={3}
            required
            placeholder="Introduce yourself and share any relevant childcare experience..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <div className="ui-field--full reg-safety-box">
            Joining LeafCare does not equal a background check. Offer references and
            a brief intro call before confirming care.
          </div>
        </form>
      </Modal>
    </section>
  );
}
