import { useEffect, useMemo, useState } from 'react';
import { Button, ErrorState, LoadingSkeleton, Modal, TextField } from './ui';

function toIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfWeek(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() - copy.getDay());
  return copy;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AvailabilityCalendar({
  caregiverId,
  apiBase,
  token,
  defaultNeighbourhood = '',
  onBack = null,
  onNotify = null,
}) {
  const [viewMode, setViewMode] = useState('weekly'); // 'weekly' | 'monthly'
  const [cursorDate, setCursorDate] = useState(() => new Date(2027, 0, 2)); // Jan 2027
  const [caregiver, setCaregiver] = useState(null);
  const [slots, setSlots] = useState([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [form, setForm] = useState({
    slot_date: '2027-01-03',
    start_time: '15:00',
    end_time: '18:00',
    neighbourhood: defaultNeighbourhood,
    note: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function loadCalendar() {
    if (!caregiverId || !token) return;
    try {
      setLoading(true);
      setError('');
      const res = await fetch(`${apiBase}/calendar/${caregiverId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not load availability calendar.');
      }
      setCaregiver(data.caregiver || null);
      setSlots(data.slots || []);
      setCanEdit(Boolean(data.canEdit));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCalendar();
  }, [caregiverId, token]);

  const slotsByDate = useMemo(() => {
    const map = {};
    for (const slot of slots) {
      if (!slot.slot_date) continue;
      if (!map[slot.slot_date]) map[slot.slot_date] = [];
      map[slot.slot_date].push(slot);
    }
    return map;
  }, [slots]);

  const daysToShow = useMemo(() => {
    if (viewMode === 'weekly') {
      const start = startOfWeek(cursorDate);
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return { date: d, iso: toIsoDate(d), inMonth: true };
      });
    }

    const first = new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1);
    const gridStart = startOfWeek(first);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return {
        date: d,
        iso: toIsoDate(d),
        inMonth: d.getMonth() === cursorDate.getMonth(),
      };
    });
  }, [viewMode, cursorDate]);

  function shiftPeriod(direction) {
    const next = new Date(cursorDate);
    if (viewMode === 'weekly') {
      next.setDate(next.getDate() + direction * 7);
    } else {
      next.setMonth(next.getMonth() + direction);
    }
    setCursorDate(next);
  }

  function openNewSlot(isoDate) {
    if (!canEdit) return;
    setEditingSlot(null);
    setForm({
      slot_date: isoDate || toIsoDate(cursorDate),
      start_time: '15:00',
      end_time: '18:00',
      neighbourhood: caregiver?.neighbourhood || defaultNeighbourhood,
      note: '',
    });
    setFormError('');
    setModalOpen(true);
  }

  function openEditSlot(slot) {
    if (!canEdit) return;
    setEditingSlot(slot);
    setForm({
      slot_date: slot.slot_date || '',
      start_time: slot.start_time || '15:00',
      end_time: slot.end_time || '18:00',
      neighbourhood: slot.neighbourhood || '',
      note: slot.note || '',
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(event) {
    event.preventDefault();
    setFormError('');
    if (!form.slot_date || !form.start_time || !form.end_time) {
      setFormError('Please select a date, start time, and end time.');
      return;
    }
    if (form.end_time <= form.start_time) {
      setFormError('End time must be after start time.');
      return;
    }

    try {
      setSaving(true);
      const isEdit = Boolean(editingSlot);
      const url = isEdit
        ? `${apiBase}/caregiver/availability/${editingSlot.id}`
        : `${apiBase}/caregiver/availability`;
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
        setFormError(data.error || 'Could not save time slot.');
        return;
      }

      setModalOpen(false);
      setEditingSlot(null);
      onNotify?.(isEdit ? 'Availability slot updated!' : 'Availability slot added!');
      loadCalendar();
    } catch {
      setFormError('Could not reach the LeafCare server.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingSlot) return;
    try {
      setDeleting(true);
      const res = await fetch(`${apiBase}/caregiver/availability/${editingSlot.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setFormError(data.error || 'Could not remove slot.');
        return;
      }
      setModalOpen(false);
      setEditingSlot(null);
      onNotify?.('Availability slot removed.');
      loadCalendar();
    } catch {
      setFormError('Could not reach the LeafCare server.');
    } finally {
      setDeleting(false);
    }
  }

  const periodLabel =
    viewMode === 'weekly'
      ? `Week of ${daysToShow[0]?.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`
      : cursorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <section className={onBack ? 'container' : ''}>
      <div className="dashboard-header" style={{ marginBottom: 16 }}>
        <div>
          <span className="eyebrow">
            {canEdit ? 'Manage Availability' : 'Approved Parent View'}
          </span>
          <h2 className="dash-section-title" style={{ marginBottom: 4 }}>
            {caregiver ? `${caregiver.full_name}'s Availability Calendar` : 'Availability Calendar'}
          </h2>
          <p className="brand-sub" style={{ margin: 0 }}>
            {canEdit
              ? 'Switch between weekly and monthly views. Overlapping time slots are prevented automatically.'
              : 'Available dates and time slots shared with approved parents.'}
          </p>
        </div>

        <div className="dashboard-actions">
          {onBack && (
            <Button variant="secondary" size="sm" onClick={onBack}>
              ← Back
            </Button>
          )}
          {canEdit && (
            <Button variant="primary" size="sm" onClick={() => openNewSlot()}>
              + Add slot
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton count={2} />
      ) : error ? (
        <ErrorState
          title="Calendar unavailable"
          message={error}
          action={
            onBack ? (
              <Button variant="secondary" onClick={onBack}>
                Go back
              </Button>
            ) : (
              <Button variant="secondary" onClick={loadCalendar}>
                Try again
              </Button>
            )
          }
        />
      ) : (
        <div className="cal-card">
          <div className="cal-toolbar">
            <div className="cal-nav">
              <Button variant="secondary" size="sm" onClick={() => shiftPeriod(-1)}>
                ←
              </Button>
              <strong className="cal-period">{periodLabel}</strong>
              <Button variant="secondary" size="sm" onClick={() => shiftPeriod(1)}>
                →
              </Button>
            </div>
            <div className="dir-role-chips" role="tablist" aria-label="Calendar view">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'weekly'}
                className={`filter-chip ${viewMode === 'weekly' ? 'active' : ''}`}
                onClick={() => setViewMode('weekly')}
              >
                Weekly
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'monthly'}
                className={`filter-chip ${viewMode === 'monthly' ? 'active' : ''}`}
                onClick={() => setViewMode('monthly')}
              >
                Monthly
              </button>
            </div>
          </div>

          <div className="cal-weekdays">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className={`cal-grid ${viewMode === 'weekly' ? 'weekly' : 'monthly'}`}>
            {daysToShow.map(({ date, iso, inMonth }) => {
              const daySlots = slotsByDate[iso] || [];
              return (
                <div
                  key={iso}
                  className={`cal-cell ${inMonth ? '' : 'outside'} ${canEdit ? 'editable' : ''}`}
                  onClick={() => canEdit && openNewSlot(iso)}
                >
                  <div className="cal-cell-head">
                    <span className="cal-date-num">{date.getDate()}</span>
                    {canEdit && viewMode === 'weekly' && (
                      <span className="cal-add-hint">+ Add</span>
                    )}
                  </div>
                  <div className="cal-slots">
                    {daySlots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        className="cal-slot-pill"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditSlot(slot);
                        }}
                        title={`${slot.time_slot} · ${slot.neighbourhood}`}
                      >
                        <strong>{slot.start_time ? `${slot.start_time}–${slot.end_time}` : slot.time_slot}</strong>
                        <span>{slot.neighbourhood}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingSlot ? 'Edit availability slot' : 'Add availability slot'}
        subtitle="Overlapping times on the same date are blocked automatically."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            {editingSlot && (
              <Button variant="danger" size="sm" isLoading={deleting} onClick={handleDelete}>
                Delete
              </Button>
            )}
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="cal-slot-form"
              isLoading={saving}
            >
              {editingSlot ? 'Save changes' : 'Add slot'}
            </Button>
          </>
        }
      >
        {formError && (
          <div className="reg-alert" role="alert">
            {formError}
          </div>
        )}
        <form id="cal-slot-form" className="ui-form-grid" onSubmit={handleSave}>
          <TextField
            id="cal-date"
            label="Date"
            type="date"
            full
            required
            value={form.slot_date}
            onChange={(e) => setForm({ ...form, slot_date: e.target.value })}
          />
          <TextField
            id="cal-start"
            label="Start time"
            type="time"
            required
            value={form.start_time}
            onChange={(e) => setForm({ ...form, start_time: e.target.value })}
          />
          <TextField
            id="cal-end"
            label="End time"
            type="time"
            required
            value={form.end_time}
            onChange={(e) => setForm({ ...form, end_time: e.target.value })}
          />
          <TextField
            id="cal-hood"
            label="Neighbourhood"
            full
            required
            value={form.neighbourhood}
            onChange={(e) => setForm({ ...form, neighbourhood: e.target.value })}
          />
          <TextField
            id="cal-note"
            label="Optional note"
            full
            placeholder="e.g. After-school pickup or homework help"
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
          />
        </form>
      </Modal>
    </section>
  );
}
