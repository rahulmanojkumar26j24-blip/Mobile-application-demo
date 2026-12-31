import { useEffect, useState } from 'react';
import { Button, Card, EmptyState, Modal, SelectField, TextField } from './ui';

function formatWhen(iso) {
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

export function AdminManagement({
  apiBase,
  token,
  currentUserId,
  reportedRequests = [],
  onSelectRequest,
  onChanged,
}) {
  const [users, setUsers] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [verifyFilter, setVerifyFilter] = useState('all');
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [reviewingUser, setReviewingUser] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [actionNote, setActionNote] = useState('');
  const [acting, setActing] = useState(false);
  const [feedback, setFeedback] = useState('');

  async function loadUsers() {
    try {
      setLoadingUsers(true);
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (verifyFilter !== 'all') params.set('verification', verifyFilter);

      const res = await fetch(`${apiBase}/admin/users?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setUsers(data.users || []);
    } finally {
      setLoadingUsers(false);
    }
  }

  async function loadAuditLog() {
    const res = await fetch(`${apiBase}/admin/audit-log`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    setAuditLog(data.actions || []);
  }

  useEffect(() => {
    const timer = window.setTimeout(loadUsers, 150);
    return () => window.clearTimeout(timer);
  }, [query, roleFilter, statusFilter, verifyFilter, token]);

  useEffect(() => {
    loadAuditLog();
  }, [token]);

  function openConfirm(config) {
    setActionNote('');
    setConfirmState(config);
  }

  async function executeConfirmedAction() {
    if (!confirmState) return;
    try {
      setActing(true);
      setFeedback('');
      const { url, method, body, successMessage } = confirmState;
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...body, note: actionNote.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback(data.error || 'Could not complete action.');
        return;
      }

      setConfirmState(null);
      if (data.user && reviewingUser?.id === data.user.id) {
        setReviewingUser(data.user);
      }
      setFeedback(successMessage);
      await Promise.all([loadUsers(), loadAuditLog()]);
      onChanged?.();
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="admin-mgmt">
      {feedback && (
        <div className="auth-info" role="status">
          {feedback}
        </div>
      )}

      {/* Reported Items Moderation Queue */}
      <div className="dash-section-header">
        <h2 className="dash-section-title" style={{ marginBottom: 0 }}>
          Reported items needing review ({reportedRequests.length})
        </h2>
      </div>
      <div className="request-grid" style={{ marginBottom: 28 }}>
        {reportedRequests.length === 0 ? (
          <EmptyState
            title="All reports resolved"
            message="There are no reported listings waiting for moderation right now."
          />
        ) : (
          reportedRequests.map((req) => (
            <Card key={req.id} status="reported">
              <div className="card-top">
                <span className="status-badge reported">Reported</span>
                <span className="category-tag">{req.category}</span>
              </div>
              <h3 className="card-title">{req.title}</h3>
              <p className="card-summary">{req.summary}</p>
              <div className="opp-card-actions">
                <Button variant="secondary" size="sm" onClick={() => onSelectRequest(req)}>
                  Inspect
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    openConfirm({
                      title: 'Dismiss report?',
                      subtitle: `Restore "${req.title}" back to pending status.`,
                      confirmLabel: 'Dismiss report',
                      variant: 'primary',
                      url: `${apiBase}/admin/reports/${req.id}/resolve`,
                      method: 'PATCH',
                      body: { decision: 'dismiss' },
                      successMessage: 'Report dismissed and listing restored.',
                    })
                  }
                >
                  Dismiss
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    openConfirm({
                      title: 'Remove unsafe listing?',
                      subtitle: `Permanently delete "${req.title}" from LeafCare.`,
                      confirmLabel: 'Remove listing',
                      variant: 'danger',
                      url: `${apiBase}/admin/reports/${req.id}/resolve`,
                      method: 'PATCH',
                      body: { decision: 'remove' },
                      successMessage: 'Unsafe listing removed and logged.',
                    })
                  }
                >
                  Remove listing
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* User Search, Filter & Management Table */}
      <h2 className="dash-section-title">Manage users ({users.length})</h2>
      <div className="admin-filter-bar">
        <input
          type="search"
          className="ui-input"
          placeholder="Search name, email, phone, or neighbourhood..."
          aria-label="Search users"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="ui-input"
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="all">All roles</option>
          <option value="parent">Parents</option>
          <option value="caregiver">Caregivers</option>
          <option value="admin">Admins</option>
        </select>
        <select
          className="ui-input"
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
        <select
          className="ui-input"
          aria-label="Filter by verification status"
          value={verifyFilter}
          onChange={(e) => setVerifyFilter(e.target.value)}
        >
          <option value="all">All verification</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending check</option>
          <option value="self-reported">Self-reported</option>
        </select>
      </div>

      <div className="members-table-wrap" style={{ marginBottom: 28 }}>
        <table className="members-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Role</th>
              <th>Account</th>
              <th>Verification</th>
              <th>Neighbourhood</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loadingUsers ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  Loading accounts...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                  No users match your search or filters.
                </td>
              </tr>
            ) : (
              users.map((member) => {
                const isSelf = member.id === currentUserId;
                const isSuspended = member.account_status === 'suspended';
                return (
                  <tr key={member.id}>
                    <td>
                      <strong>{member.full_name}</strong>
                      <div className="brand-sub">{member.email}</div>
                    </td>
                    <td>
                      <span className={`status-badge ${member.role === 'admin' ? 'completed' : 'active'}`}>
                        {member.role}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${isSuspended ? 'cancelled' : 'accepted'}`}>
                        {member.account_status || 'active'}
                      </span>
                    </td>
                    <td>
                      <span className="dir-verify-pill">
                        {member.verification_status || 'self-reported'}
                      </span>
                    </td>
                    <td>{member.neighbourhood}</td>
                    <td>
                      <div className="opp-card-actions">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setReviewingUser(member)}
                        >
                          Review
                        </Button>
                        {!isSelf && (
                          <Button
                            variant={isSuspended ? 'primary' : 'danger'}
                            size="sm"
                            onClick={() =>
                              openConfirm({
                                title: isSuspended ? 'Restore account?' : 'Suspend account?',
                                subtitle: isSuspended
                                  ? `Allow ${member.full_name} to sign in again.`
                                  : `Block ${member.full_name} from signing in and revoke active sessions.`,
                                confirmLabel: isSuspended ? 'Restore account' : 'Suspend account',
                                variant: isSuspended ? 'primary' : 'danger',
                                url: `${apiBase}/admin/users/${member.id}/status`,
                                method: 'PATCH',
                                body: { status: isSuspended ? 'active' : 'suspended' },
                                successMessage: isSuspended
                                  ? `${member.full_name}'s account has been restored.`
                                  : `${member.full_name}'s account has been suspended.`,
                              })
                            }
                          >
                            {isSuspended ? 'Restore' : 'Suspend'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Audit Log of Every Admin Action */}
      <h2 className="dash-section-title">Admin action log ({auditLog.length})</h2>
      <div className="side-panel">
        {auditLog.length === 0 ? (
          <p className="brand-sub" style={{ margin: 0 }}>
            No moderation actions recorded yet. Every suspension, restoration, verification
            update, and listing removal will appear here automatically.
          </p>
        ) : (
          <div className="update-list">
            {auditLog.map((entry) => (
              <div
                key={entry.id}
                className={`update-item ${
                  entry.action_type.includes('suspend') || entry.action_type.includes('remove')
                    ? 'cancelled'
                    : entry.action_type.includes('restore') || entry.action_type.includes('verify')
                      ? 'accepted'
                      : 'pending'
                }`}
              >
                <div className="notif-title-row">
                  <strong>
                    {entry.action_type.replaceAll('_', ' ')} · {entry.target_label}
                  </strong>
                  <span className="category-tag">{formatWhen(entry.created_at)}</span>
                </div>
                <span>
                  By {entry.admin_name}
                  {entry.note ? ` — ${entry.note}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review User Profile Modal */}
      <Modal
        open={Boolean(reviewingUser)}
        title={reviewingUser?.full_name || 'Member profile'}
        subtitle={reviewingUser ? `${reviewingUser.role} · ${reviewingUser.email}` : ''}
        onClose={() => setReviewingUser(null)}
        footer={
          <Button variant="secondary" size="sm" onClick={() => setReviewingUser(null)}>
            Close
          </Button>
        }
      >
        {reviewingUser && (
          <div className="confirm-summary">
            <div className="detail-grid">
              <div className="detail-item">
                <span>Phone</span>
                <strong>{reviewingUser.phone || '—'}</strong>
              </div>
              <div className="detail-item">
                <span>Neighbourhood</span>
                <strong>{reviewingUser.neighbourhood}</strong>
              </div>
              <div className="detail-item">
                <span>Account status</span>
                <strong>{reviewingUser.account_status || 'active'}</strong>
              </div>
            </div>

            {reviewingUser.bio && (
              <div className="confirm-notes">
                <span>Bio</span>
                <p>{reviewingUser.bio}</p>
              </div>
            )}
            {reviewingUser.experience && (
              <div className="confirm-notes">
                <span>Experience</span>
                <p>{reviewingUser.experience}</p>
              </div>
            )}
            {reviewingUser.skills && (
              <div className="confirm-notes">
                <span>Skills</span>
                <p>{reviewingUser.skills}</p>
              </div>
            )}

            <SelectField
              id="admin-verify-select"
              label="Verification status"
              value={reviewingUser.verification_status || 'self-reported'}
              options={[
                { value: 'self-reported', label: 'Self-reported (unverified)' },
                { value: 'pending', label: 'Pending verification check' },
                { value: 'verified', label: 'Verified by LeafCare' },
              ]}
              onChange={(e) => {
                const nextVerify = e.target.value;
                openConfirm({
                  title: 'Update verification status?',
                  subtitle: `Set ${reviewingUser.full_name} to "${nextVerify}".`,
                  confirmLabel: 'Confirm update',
                  variant: 'primary',
                  url: `${apiBase}/admin/users/${reviewingUser.id}/verification`,
                  method: 'PATCH',
                  body: { verification_status: nextVerify },
                  successMessage: `Verification updated to ${nextVerify}.`,
                });
              }}
            />
          </div>
        )}
      </Modal>

      {/* Confirmation Prompt Modal */}
      <Modal
        open={Boolean(confirmState)}
        title={confirmState?.title || 'Confirm action'}
        subtitle={confirmState?.subtitle || ''}
        onClose={() => setConfirmState(null)}
        footer={
          <>
            <Button variant="secondary" type="button" onClick={() => setConfirmState(null)}>
              Cancel
            </Button>
            <Button
              variant={confirmState?.variant || 'primary'}
              isLoading={acting}
              onClick={executeConfirmedAction}
            >
              {confirmState?.confirmLabel || 'Confirm'}
            </Button>
          </>
        }
      >
        <TextField
          id="admin-action-note"
          label="Admin note (saved to action log)"
          full
          placeholder="Optional reason or reference..."
          value={actionNote}
          onChange={(e) => setActionNote(e.target.value)}
        />
      </Modal>
    </div>
  );
}
