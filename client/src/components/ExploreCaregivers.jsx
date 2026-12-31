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

function buildInitial(editingOffer, currentUser) {
  if (editingOffer) {
    return {
      title: editingOffer.title || '',
      available_dates: editingOffer.available_dates || '',
      time_slots: editingOffer.time_slots || '',
      neighbourhood: editingOffer.neighbourhood || '',
      experience: editingOffer.experience || '',
      skills: editingOffer.skills || '',
      preferred_ages: editingOffer.preferred_ages || '',
      notes: editingOffer.notes || '',
    };
  }
  return {
    title: '',
    available_dates: '',
    time_slots: '',
    neighbourhood: currentUser?.neighbourhood || '',
    experience: currentUser?.experience || '',
    skills: currentUser?.skills || '',
    preferred_ages: '',
    notes: '',
  };
}

export function ExploreCaregivers({
  apiBase,
  currentUser = null,
  token = '',
  refreshKey = 0,
  onOpenAuth = null,
  onNotify = null,
}) {
  const [offers, setOffers] = useState([]);
  const [neighbourhoods, setNeighbourhoods] = useState([]);
  const [query, setQuery] = useState('');
  const [hoodFilter, setHoodFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState(null);
  const [form, setForm] = useState(() => buildInitial(null, currentUser));
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  async function loadOffers() {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (hoodFilter !== 'all') params.set('neighbourhood', hoodFilter);
      const res = await fetch(`${apiBase}/caregiver-offers?${params.toString()}`);
      if (!res.ok) throw new Error('Could not load caregiver offers.');
      const data = await res.json();
      setOffers(data.offers || []);
      setNeighbourhoods(data.neighbourhoods || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(loadOffers, 150);
    return () => window.clearTimeout(timer);
  }, [query, hoodFilter, refreshKey]);

  const canPostOffer =
    currentUser && (currentUser.role === 'caregiver' || currentUser.role === 'admin');

  function openCreate() {
    if (!currentUser) {
      onNotify?.('Please sign in as a caregiver to post an offer.', 'error');
      onOpenAuth?.();
      return;
    }
    if (!canPostOffer) {
      onNotify?.('Only caregivers can post offers of help.', 'error');
      return;
    }
    setEditingOffer(null);
    setForm(buildInitial(null, currentUser));
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(offer) {
    setEditingOffer(offer);
    setForm(buildInitial(offer, currentUser));
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    setFormError('');
    try {
      setSaving(true);
      const isEdit = Boolean(editingOffer);
      const url = isEdit
        ? `${apiBase}/caregiver-offers/${editingOffer.id}`
        : `${apiBase}/caregiver-offers`;
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'Could not save your offer.');
        return;
      }

      setModalOpen(false);
      setEditingOffer(null);
      onNotify?.(isEdit ? 'Offer updated!' : 'Your offer of help is live!');
      loadOffers();
    } catch {
      setFormError('Could not reach the LeafCare server.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(offerId) {
    try {
      setRemovingId(offerId);
      const res = await fetch(`${apiBase}/caregiver-offers/${offerId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(data.error || 'Could not remove offer.', 'error');
        return;
      }
      setConfirmRemoveId(null);
      onNotify?.('Offer removed.');
      loadOffers();
    } catch {
      onNotify?.('Could not reach the LeafCare server.', 'error');
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section id="caregivers" className="page-section">
      <div className="section-header-row">
        <div className="section-heading" style={{ marginBottom: 0 }}>
          <span className="eyebrow">Explore Caregivers</span>
          <h2>Caregivers offering everyday help</h2>
          <p>
            Browse available dates, time slots, preferred ages, experience, and skills
            shared by local caregivers.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={openCreate}>
          + Post offer of help
        </Button>
      </div>

      <div className="dir-toolbar">
        <input
          type="search"
          className="ui-input dir-search"
          placeholder="Search skills, preferred ages, caregiver, or neighbourhood..."
          aria-label="Search caregiver offers"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="ui-input dir-hood-select"
          aria-label="Filter caregiver offers by neighbourhood"
          value={hoodFilter}
          onChange={(e) => setHoodFilter(e.target.value)}
        >
          <option value="all">All neighbourhoods</option>
          {neighbourhoods.map((hood) => (
            <option key={hood} value={hood}>
              {hood}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton count={2} />
      ) : error ? (
        <ErrorState
          message={error}
          action={
            <Button variant="secondary" onClick={loadOffers}>
              Try again
            </Button>
          }
        />
      ) : offers.length === 0 ? (
        <EmptyState
          title="No caregiver offers found"
          message="Try clearing your search filter or post a new offer of help."
          action={
            query || hoodFilter !== 'all' ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setHoodFilter('all');
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button variant="primary" onClick={openCreate}>
                Post first offer
              </Button>
            )
          }
        />
      ) : (
        <div className="request-grid">
          {offers.map((offer) => {
            const isOwner =
              currentUser &&
              (currentUser.id === offer.user_id || currentUser.role === 'admin');
            const initials = (offer.caregiver_name || 'C')
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((p) => p[0].toUpperCase())
              .join('');

            return (
              <Card key={offer.id} status="active" interactive>
                <div className="dir-card-head">
                  <div className="dir-avatar">
                    {offer.caregiver_photo ? (
                      <img src={offer.caregiver_photo} alt={offer.caregiver_name} />
                    ) : (
                      <span>{initials}</span>
                    )}
                  </div>
                  <div className="dir-identity">
                    <strong className="req-parent-name">{offer.caregiver_name}</strong>
                    <div className="dir-badges" style={{ marginTop: 4 }}>
                      <span className="status-badge active">Offer of help</span>
                      {offer.review_count > 0 && (
                        <span className="rating-pill" title={`${offer.review_count} reviews`}>
                          ★ {Number(offer.average_rating).toFixed(1)} ({offer.review_count})
                        </span>
                      )}
                      <span
                        className={`dir-verify-pill ${
                          offer.verification_status === 'verified' ? 'verify-badge--verified' : ''
                        }`}
                      >
                        {offer.verification_status === 'verified'
                          ? '✓ Verified'
                          : offer.verification_status === 'pending'
                            ? 'Pending check'
                            : 'Not background-checked'}
                      </span>
                    </div>
                  </div>
                </div>

                <h3 className="card-title">{offer.title}</h3>

                <div className="dir-meta" style={{ marginTop: 8 }}>
                  <div>
                    <span>Dates</span>
                    <strong>{offer.available_dates}</strong>
                  </div>
                  <div>
                    <span>Time slots</span>
                    <strong>{offer.time_slots}</strong>
                  </div>
                  <div>
                    <span>Neighbourhood</span>
                    <strong>{offer.neighbourhood}</strong>
                  </div>
                  <div>
                    <span>Preferred ages</span>
                    <strong>{offer.preferred_ages}</strong>
                  </div>
                  <div>
                    <span>Experience</span>
                    <strong>{offer.experience}</strong>
                  </div>
                  <div>
                    <span>Skills</span>
                    <strong>{offer.skills}</strong>
                  </div>
                </div>

                {offer.notes && <p className="card-summary">{offer.notes}</p>}

                {isOwner && (
                  <div className="opp-card-actions" style={{ marginTop: 10 }}>
                    {confirmRemoveId === offer.id ? (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmRemoveId(null)}
                        >
                          Keep
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          isLoading={removingId === offer.id}
                          onClick={() => handleRemove(offer.id)}
                        >
                          Confirm remove
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEdit(offer)}
                        >
                          Edit offer
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setConfirmRemoveId(offer.id)}
                        >
                          Remove
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Post / Edit Caregiver Offer Modal */}
      <Modal
        open={modalOpen}
        title={editingOffer ? 'Edit your offer of help' : 'Post an offer of help'}
        subtitle="Share your available dates, time slots, preferred ages, skills, and notes."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="cg-offer-form"
              isLoading={saving}
            >
              {editingOffer ? 'Save changes' : 'Post offer'}
            </Button>
          </>
        }
      >
        {formError && (
          <div className="reg-alert" role="alert">
            {formError}
          </div>
        )}
        <form id="cg-offer-form" className="ui-form-grid" onSubmit={handleSave}>
          <TextField
            id="cgo-title"
            label="Offer title"
            full
            required
            placeholder="e.g. Weekday after-school care & homework help"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <TextField
            id="cgo-dates"
            label="Available dates"
            required
            placeholder="e.g. Tue, Thu & Fri"
            value={form.available_dates}
            onChange={(e) => setForm({ ...form, available_dates: e.target.value })}
          />
          <TextField
            id="cgo-times"
            label="Time slots"
            required
            placeholder="e.g. 3:30 PM – 6:30 PM"
            value={form.time_slots}
            onChange={(e) => setForm({ ...form, time_slots: e.target.value })}
          />
          <TextField
            id="cgo-hood"
            label="Neighbourhood"
            required
            placeholder="e.g. Maple Street"
            value={form.neighbourhood}
            onChange={(e) => setForm({ ...form, neighbourhood: e.target.value })}
          />
          <TextField
            id="cgo-ages"
            label="Preferred ages"
            required
            placeholder="e.g. Ages 4–9"
            value={form.preferred_ages}
            onChange={(e) => setForm({ ...form, preferred_ages: e.target.value })}
          />
          <TextField
            id="cgo-exp"
            label="Experience"
            full
            required
            placeholder="e.g. 4 years neighborhood childcare & tutoring"
            value={form.experience}
            onChange={(e) => setForm({ ...form, experience: e.target.value })}
          />
          <TextField
            id="cgo-skills"
            label="Skills"
            full
            required
            placeholder="e.g. First aid, Homework help, Meal prep"
            value={form.skills}
            onChange={(e) => setForm({ ...form, skills: e.target.value })}
          />
          <TextAreaField
            id="cgo-notes"
            label="Notes (optional)"
            rows={2}
            placeholder="References, allergies comfort level, video call intro..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </form>
      </Modal>
    </section>
  );
}
