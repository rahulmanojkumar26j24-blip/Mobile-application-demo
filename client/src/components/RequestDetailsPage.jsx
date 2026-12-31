import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  ErrorState,
  LoadingSkeleton,
  Modal,
  SelectField,
  TextAreaField,
  TextField,
} from './ui';

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'reported', label: 'Reported' },
];

const LIFECYCLE_STEPS = [
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
];

function formatTimestamp(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function RequestDetailsPage({
  requestId,
  apiBase,
  currentUser = null,
  token = '',
  refreshKey = 0,
  onBack,
  onEdit,
  onDeleted,
  onStatusUpdated,
  onOpenAuth,
  onNotify,
  onReportRequest,
}) {
  const [request, setRequest] = useState(null);
  const [parentSummary, setParentSummary] = useState(null);
  const [offers, setOffers] = useState([]);
  const [events, setEvents] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [offersCount, setOffersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [actingOfferId, setActingOfferId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Caregiver respond modal
  const [respondOpen, setRespondOpen] = useState(false);
  const [availability, setAvailability] = useState('');
  const [message, setMessage] = useState('');
  const [respondError, setRespondError] = useState('');
  const [submittingRespond, setSubmittingRespond] = useState(false);

  async function loadDetails() {
    if (!requestId) return;
    try {
      setLoading(true);
      setError('');
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/requests/${requestId}`, { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not load request details.');
      }
      setRequest(data.request || data);
      setParentSummary(data.parent_summary || null);
      setOffers(data.offers || []);
      setEvents(data.events || []);
      setOffersCount(data.offers_count ?? 0);

      // Load reviews for this exchange
      const rvRes = await fetch(`${apiBase}/requests/${requestId}/reviews`);
      if (rvRes.ok) {
        const rvData = await rvRes.json();
        setReviews(rvData.reviews || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetails();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [requestId, token, refreshKey]);

  const isOwner = Boolean(currentUser && request && currentUser.id === request.owner_id);
  const isAdmin = Boolean(currentUser && currentUser.role === 'admin');
  const isCaregiver = Boolean(currentUser && !isOwner && !isAdmin);

  async function handleStatusChange(newStatus) {
    try {
      setUpdatingStatus(true);
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/requests/${request.id}/status`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: newStatus }),
      });
      const updated = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(updated.error || 'Could not update status.');
      setRequest(updated);
      if (Array.isArray(updated.events)) setEvents(updated.events);
      onStatusUpdated?.(updated);
      onNotify?.(`Exchange moved to ${newStatus.replace('_', ' ')}.`);
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleDelete() {
    try {
      setUpdatingStatus(true);
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${apiBase}/requests/${request.id}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not delete request.');
      }
      onNotify?.('Childcare request removed.');
      onDeleted?.(request.id);
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleOfferDecision(offerId, decision) {
    try {
      setActingOfferId(offerId);
      const res = await fetch(`${apiBase}/offers/${offerId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: decision }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not update offer.');
      onNotify?.(decision === 'accepted' ? 'Offer accepted!' : 'Offer declined.');
      loadDetails();
    } catch (err) {
      onNotify?.(err.message, 'error');
    } finally {
      setActingOfferId(null);
    }
  }

  async function handleRespond(event) {
    event.preventDefault();
    setRespondError('');
    try {
      setSubmittingRespond(true);
      const res = await fetch(`${apiBase}/requests/${request.id}/respond`, {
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
      setRespondOpen(false);
      setAvailability('');
      setMessage('');
      onNotify?.('Your offer has been sent to the parent!');
      loadDetails();
    } catch {
      setRespondError('Could not reach the LeafCare server.');
    } finally {
      setSubmittingRespond(false);
    }
  }

  async function handleSubmitReview(event) {
    event.preventDefault();
    setReviewError('');
    try {
      setSubmittingReview(true);
      const res = await fetch(`${apiBase}/requests/${request.id}/reviews`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReviewError(data.error || 'Could not submit your review.');
        return;
      }
      setReviews((prev) => [data, ...prev]);
      setReviewComment('');
      onNotify?.('Thank you! Your review has been posted.');
    } catch {
      setReviewError('Could not reach the LeafCare server.');
    } finally {
      setSubmittingReview(false);
    }
  }

  const parentInitials = (parentSummary?.full_name || 'P')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <section className="container req-page">
      <div className="req-page__topbar">
        <Button variant="secondary" size="sm" onClick={onBack}>
          ← Back
        </Button>
        {request && (
          <span className={`status-badge ${request.status}`}>
            Current status: {request.status}
          </span>
        )}
      </div>

      {loading ? (
        <LoadingSkeleton count={2} />
      ) : error || !request ? (
        <ErrorState
          title="Could not open this request"
          message={error || 'This childcare request may have been removed.'}
          action={
            <Button variant="secondary" onClick={onBack}>
              Return to listings
            </Button>
          }
        />
      ) : (
        <div className="req-page__layout">
          {/* Main Column: Full Request Details + Offers */}
          <div className="req-page__main">
            <Card status={request.status}>
              <div className="card-top">
                <div className="badge-row">
                  <span className={`status-badge ${request.status}`}>
                    {request.status}
                  </span>
                  <span className="category-tag">{request.category}</span>
                </div>
                <span className="category-tag">
                  {offersCount} {offersCount === 1 ? 'offer' : 'offers'}
                </span>
              </div>

              <h1 className="req-page__title">{request.title}</h1>
              <p className="req-page__desc">{request.summary}</p>

              <div className="detail-grid req-page__grid">
                <div className="detail-item">
                  <span>Date</span>
                  <strong>{request.request_date || 'Flexible'}</strong>
                </div>
                <div className="detail-item">
                  <span>Time</span>
                  <strong>
                    {request.start_time && request.end_time
                      ? `${request.start_time} – ${request.end_time}`
                      : request.schedule}
                  </strong>
                </div>
                <div className="detail-item">
                  <span>Neighbourhood</span>
                  <strong>{request.location}</strong>
                </div>
                <div className="detail-item">
                  <span>Number of children</span>
                  <strong>
                    {request.num_children || 1}{' '}
                    {(request.num_children || 1) === 1 ? 'child' : 'children'}
                  </strong>
                </div>
                <div className="detail-item">
                  <span>Age range</span>
                  <strong>{request.age_range || 'See description'}</strong>
                </div>
                <div className="detail-item">
                  <span>Type of help</span>
                  <strong>{request.category}</strong>
                </div>
              </div>

              {request.special_notes && (
                <div className="confirm-notes" style={{ marginTop: 14 }}>
                  <span>Special notes from family</span>
                  <p>{request.special_notes}</p>
                </div>
              )}

              {/* Exchange Lifecycle Progress Strip */}
              <div className="lifecycle-bar" aria-label="Exchange stage progress">
                {LIFECYCLE_STEPS.map((step, idx) => {
                  const stageOrder = ['pending', 'accepted', 'in_progress', 'completed'];
                  const normalized = request.status === 'active' ? 'in_progress' : request.status;
                  const currentIdx = stageOrder.indexOf(normalized);
                  const isDone = currentIdx >= idx && currentIdx !== -1;
                  const isCurrent = normalized === step.key;
                  return (
                    <div
                      key={step.key}
                      className={`lifecycle-step ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''}`}
                    >
                      <span className="lifecycle-dot" />
                      <span className="lifecycle-label">{step.label}</span>
                    </div>
                  );
                })}
              </div>

              {(request.accepted_at || request.rejected_at || request.started_at || request.completed_at || request.cancelled_at) && (
                <div className="lifecycle-timestamps">
                  {request.accepted_at && <span>Accepted: {formatTimestamp(request.accepted_at)}</span>}
                  {request.rejected_at && <span>Rejected: {formatTimestamp(request.rejected_at)}</span>}
                  {request.started_at && <span>In progress: {formatTimestamp(request.started_at)}</span>}
                  {request.completed_at && <span>Completed: {formatTimestamp(request.completed_at)}</span>}
                  {request.cancelled_at && <span>Cancelled: {formatTimestamp(request.cancelled_at)}</span>}
                </div>
              )}
            </Card>

            {events.length > 0 && (
              <div className="side-panel" style={{ marginTop: 18 }}>
                <h3>Exchange history</h3>
                <div className="update-list">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className={`update-item ${ev.to_status === 'in_progress' ? 'active' : ev.to_status === 'rejected' ? 'cancelled' : ev.to_status}`}
                    >
                      <div className="notif-title-row">
                        <strong>
                          {(ev.from_status || 'new').replace('_', ' ')} → {ev.to_status.replace('_', ' ')}
                        </strong>
                        <span className="category-tag">{formatTimestamp(ev.created_at)}</span>
                      </div>
                      <span>
                        Updated by {ev.actor_name} ({ev.actor_role})
                        {ev.note ? ` · ${ev.note}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <aside className="safety-notice" style={{ marginTop: 18, marginBottom: 0 }}>
              <div>
                <strong>Safety reminder for families</strong>
                <p>
                  Joining the platform does not equal a background check. Always
                  verify personal references and meet in a comfortable setting
                  before confirming care.
                </p>
              </div>
            </aside>

            {/* Reviews & Ratings (shown when completed or reviews exist) */}
            {(request.status === 'completed' || reviews.length > 0) && (
              <div className="side-panel" style={{ marginTop: 18 }}>
                <h3>Reviews & ratings</h3>

                {request.status === 'completed' && currentUser && !reviews.some((rv) => rv.reviewer_id === currentUser.id) && (
                  <form className="review-form" onSubmit={handleSubmitReview}>
                    {reviewError && <div className="reg-alert" role="alert">{reviewError}</div>}
                    <div className="star-picker" role="radiogroup" aria-label="Star rating">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          role="radio"
                          aria-checked={reviewRating === star}
                          aria-label={`${star} star${star === 1 ? '' : 's'}`}
                          className={`star-btn ${reviewRating >= star ? 'filled' : ''}`}
                          onClick={() => setReviewRating(star)}
                        >
                          ★
                        </button>
                      ))}
                      <span className="category-tag">{reviewRating} / 5 stars</span>
                    </div>
                    <TextAreaField
                      id="review-comment"
                      label="Share your feedback"
                      rows={2}
                      required
                      placeholder="How did the exchange go? Your feedback helps the community."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      type="submit"
                      isLoading={submittingReview}
                    >
                      Submit review
                    </Button>
                  </form>
                )}

                {reviews.length === 0 ? (
                  <p className="brand-sub">No reviews yet for this completed exchange.</p>
                ) : (
                  <div className="update-list" style={{ marginTop: 12 }}>
                    {reviews.map((rv) => (
                      <div key={rv.id} className="update-item completed">
                        <div className="notif-title-row">
                          <strong>{rv.reviewer_name}</strong>
                          <span className="rating-pill">★ {rv.rating}.0</span>
                        </div>
                        <span style={{ display: 'block', marginTop: 4 }}>{rv.comment}</span>
                        <span className="category-tag" style={{ display: 'block', marginTop: 4 }}>
                          {formatTimestamp(rv.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Incoming Offers visible to Parent Owner or Admin */}
            {(isOwner || isAdmin) && (
              <div className="req-page__offers">
                <div className="dash-section-header">
                  <h2 className="dash-section-title" style={{ marginBottom: 0 }}>
                    Caregiver offers ({offers.length})
                  </h2>
                </div>
                {offers.length === 0 ? (
                  <p className="brand-sub">
                    No caregivers have responded to this request yet.
                  </p>
                ) : (
                  <div className="offers-list">
                    {offers.map((offer) => (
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
                        <p className="card-summary">{offer.message}</p>
                        {offer.status === 'new' && isOwner && (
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
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sidebar Column: Parent Summary + Role-Specific Actions */}
          <aside className="req-page__side">
            <div className="side-panel">
              <h3>About the parent</h3>
              <div className="dir-card-head" style={{ marginTop: 12 }}>
                <div className="dir-avatar">
                  {parentSummary?.photo_data ? (
                    <img src={parentSummary.photo_data} alt={parentSummary.full_name} />
                  ) : (
                    <span>{parentInitials}</span>
                  )}
                </div>
                <div className="dir-identity">
                  <strong className="req-parent-name">
                    {parentSummary?.full_name || request.family_name}
                  </strong>
                  <div className="dir-badges" style={{ marginTop: 4 }}>
                    <span className="status-badge completed">Parent</span>
                    <span className="dir-verify-pill">Not background-checked</span>
                  </div>
                </div>
              </div>
              <div className="dir-hood">{parentSummary?.neighbourhood || request.location}</div>
              {parentSummary?.bio && <p className="dir-bio">{parentSummary.bio}</p>}
              {(parentSummary?.experience || parentSummary?.skills) && (
                <div className="dir-meta">
                  {parentSummary.experience && (
                    <div>
                      <span>Family context</span>
                      <strong>{parentSummary.experience}</strong>
                    </div>
                  )}
                  {parentSummary.skills && (
                    <div>
                      <span>Interests / swaps</span>
                      <strong>{parentSummary.skills}</strong>
                    </div>
                  )}
                </div>
              )}
              <div className="dir-privacy-note">
                Private email and phone are hidden for safety.
              </div>
            </div>

            <div className="side-panel req-actions-panel">
              <h3>
                {isOwner
                  ? 'Manage your request'
                  : isAdmin
                    ? 'Admin moderation'
                    : isCaregiver
                      ? 'Interested in helping?'
                      : 'Want to respond?'}
              </h3>

              {isOwner && (
                <div className="req-action-stack">
                  <Button variant="primary" fullWidth onClick={() => onEdit?.(request)}>
                    Edit request
                  </Button>
                  {request.status === 'pending' && (
                    <>
                      <Button
                        variant="secondary"
                        fullWidth
                        isLoading={updatingStatus}
                        onClick={() => handleStatusChange('accepted')}
                      >
                        Accept exchange
                      </Button>
                      <Button
                        variant="danger"
                        fullWidth
                        isLoading={updatingStatus}
                        onClick={() => handleStatusChange('rejected')}
                      >
                        Reject exchange
                      </Button>
                    </>
                  )}
                  {request.status === 'accepted' && (
                    <Button
                      variant="secondary"
                      fullWidth
                      isLoading={updatingStatus}
                      onClick={() => handleStatusChange('in_progress')}
                    >
                      Start exchange (in progress)
                    </Button>
                  )}
                  {(request.status === 'active' || request.status === 'in_progress') && (
                    <Button
                      variant="secondary"
                      fullWidth
                      isLoading={updatingStatus}
                      onClick={() => handleStatusChange('completed')}
                    >
                      Mark as completed
                    </Button>
                  )}
                  {['pending', 'accepted', 'active', 'in_progress'].includes(request.status) && (
                    <Button
                      variant="danger"
                      fullWidth
                      isLoading={updatingStatus}
                      onClick={() => handleStatusChange('cancelled')}
                    >
                      Cancel exchange
                    </Button>
                  )}
                  <SelectField
                    id="page-status-select"
                    label="Update status"
                    options={STATUS_OPTIONS}
                    value={request.status}
                    disabled={updatingStatus}
                    onChange={(e) => handleStatusChange(e.target.value)}
                  />
                  {!confirmDelete ? (
                    <Button
                      variant="danger"
                      fullWidth
                      onClick={() => setConfirmDelete(true)}
                    >
                      Delete request
                    </Button>
                  ) : (
                    <div className="req-confirm-del">
                      <span>Remove this request permanently?</span>
                      <div className="offer-actions">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmDelete(false)}
                        >
                          Keep post
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          isLoading={updatingStatus}
                          onClick={handleDelete}
                        >
                          Confirm delete
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isAdmin && (
                <div className="req-action-stack">
                  <SelectField
                    id="admin-status-select"
                    label="Moderate status"
                    options={STATUS_OPTIONS}
                    value={request.status}
                    disabled={updatingStatus}
                    onChange={(e) => handleStatusChange(e.target.value)}
                  />
                  <Button
                    variant="secondary"
                    fullWidth
                    onClick={() => onEdit?.(request)}
                  >
                    Edit listing
                  </Button>
                  {!confirmDelete ? (
                    <Button
                      variant="danger"
                      fullWidth
                      onClick={() => setConfirmDelete(true)}
                    >
                      Remove listing
                    </Button>
                  ) : (
                    <div className="req-confirm-del">
                      <span>Remove this listing permanently?</span>
                      <div className="offer-actions">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmDelete(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          isLoading={updatingStatus}
                          onClick={handleDelete}
                        >
                          Confirm remove
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {isCaregiver && (
                <div className="req-action-stack">
                  {request.status === 'pending' || request.status === 'active' || request.status === 'accepted' ? (
                    <>
                      <p className="brand-sub" style={{ margin: 0 }}>
                        Send your availability and a warm note directly to the parent.
                      </p>
                      <Button
                        variant="primary"
                        fullWidth
                        onClick={() => {
                          setAvailability(currentUser.availability || request.schedule || '');
                          setMessage('');
                          setRespondError('');
                          setRespondOpen(true);
                        }}
                      >
                        Respond to request
                      </Button>
                    </>
                  ) : (
                    <p className="brand-sub" style={{ margin: 0 }}>
                      This request is currently <strong>{request.status}</strong> and no
                      longer accepting new responses.
                    </p>
                  )}
                  <Button variant="secondary" fullWidth onClick={onBack}>
                    Browse more requests
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    fullWidth
                    onClick={() =>
                      onReportRequest?.({
                        type: 'request',
                        id: request.id,
                        label: request.title,
                      })
                    }
                  >
                    Report suspicious request
                  </Button>
                </div>
              )}

              {!currentUser && (
                <div className="req-action-stack">
                  <p className="brand-sub" style={{ margin: 0 }}>
                    Sign in as a caregiver to respond to this family or as the parent
                    to manage your post.
                  </p>
                  <Button variant="primary" fullWidth onClick={() => onOpenAuth?.()}>
                    Sign in to respond
                  </Button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Caregiver Respond Modal */}
      <Modal
        open={respondOpen}
        title="Respond to request"
        subtitle={request ? `${request.title} · ${request.location}` : ''}
        onClose={() => setRespondOpen(false)}
        footer={
          <>
            <Button variant="secondary" type="button" onClick={() => setRespondOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="details-respond-form"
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
        <form id="details-respond-form" className="ui-form-grid" onSubmit={handleRespond}>
          <TextField
            id="det-resp-avail"
            label="Your availability"
            full
            required
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
          />
          <TextAreaField
            id="det-resp-msg"
            label="Short note to the parent"
            rows={3}
            required
            placeholder="Introduce yourself and share your relevant experience..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </form>
      </Modal>
    </section>
  );
}
