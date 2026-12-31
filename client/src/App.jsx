import { useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal.jsx';
import { AvailabilityCalendar } from './components/AvailabilityCalendar.jsx';
import { CommunityDirectory } from './components/CommunityDirectory.jsx';
import { ExploreCaregivers } from './components/ExploreCaregivers.jsx';
import { ExploreOpportunities } from './components/ExploreOpportunities.jsx';
import { MessagesPage } from './components/MessagesPage.jsx';
import { ProfileModal } from './components/ProfileModal.jsx';
import { RegisterModal } from './components/RegisterModal.jsx';
import { ReportModal } from './components/ReportModal.jsx';
import { RequestDetailsPage } from './components/RequestDetailsPage.jsx';
import { RequestFormModal } from './components/RequestFormModal.jsx';
import { RoleDashboard } from './components/RoleDashboard.jsx';
import { SafetyPrivacyPage } from './components/SafetyPrivacyPage.jsx';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  SelectField,
  TextAreaField,
  TextField,
  Toast,
} from './components/ui';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const NAV_LINKS = [
  { href: '#home', label: 'Home' },
  { href: '#about', label: 'About' },
  { href: '#opportunities', label: 'Opportunities' },
  { href: '#caregivers', label: 'Caregivers' },
  { href: '#directory', label: 'Directory' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#contact', label: 'Contact' },
];

const COMMUNITY_BENEFITS = [
  {
    title: 'Warm local circles',
    body: 'Connect with nearby families and neighbors who share your rhythm and care values.',
  },
  {
    title: 'Clear status strips',
    body: 'Spot pending, active, completed, and cancelled requests immediately with soft colour strips.',
  },
  {
    title: 'Flexible everyday help',
    body: 'Coordinate after-school pickup, elder companionship, errands, pet care, and home support.',
  },
  {
    title: 'Safety-first reminders',
    body: 'Gentle prompts help families verify references, meet first, and make thoughtful choices.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Share a request',
    body: 'Post what would make your week easier—timing, neighborhood, and a few friendly details.',
  },
  {
    step: '02',
    title: 'Connect & review',
    body: 'Hear from nearby helpers and track every update from pending to accepted or active.',
  },
  {
    step: '03',
    title: 'Verify & meet first',
    body: 'Check personal references and arrange a comfortable chat before confirming support.',
  },
  {
    step: '04',
    title: 'Care with confidence',
    body: 'Keep completed history neatly saved and flag anything unclear for community review.',
  },
];

const TESTIMONIALS = [
  {
    quote:
      'Having a calm, neighborly place to find after-school help has eased our busiest weekday evenings.',
    name: 'Maya & Arun Nair',
    role: 'Greenwood Lane',
  },
  {
    quote:
      'The safety reminders and clear status strips make it effortless to stay organized and thoughtful.',
    name: 'Priya Menon',
    role: 'Maple Street',
  },
  {
    quote:
      'Our grandmother looks forward to her Tuesday tea visits. It truly feels like a welcoming community.',
    name: 'The Patel Family',
    role: 'Cedar Park',
  },
];

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted,active', label: 'Accepted / Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled,reported', label: 'Cancelled / Reported' },
];

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'reported', label: 'Reported' },
];

const CATEGORY_OPTIONS = [
  'Childcare',
  'Elder Support',
  'Home Help',
  'Errands',
  'Pet Care',
  'Tutoring',
];

const INITIAL_FORM = {
  title: '',
  family_name: '',
  category: 'Childcare',
  schedule: '',
  location: '',
  summary: '',
};

function LeafIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5 19c8 0 14-5.5 14-14-8.5 0-14 6-14 14Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 19c2.5-3.5 5.5-6.5 9-9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 21a1.7 1.7 0 0 0 3 0"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3 5 6v6c0 4.5 3 8 7 9 4-1 7-4.5 7-9V6l-7-3Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export default function App() {
  const [requests, setRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [health, setHealth] = useState({ database: 'checking' });
  const [activeFilter, setActiveFilter] = useState('all');
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifCategory, setNotifCategory] = useState('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sessionToken, setSessionToken] = useState(
    () => localStorage.getItem('leafcare_token') || sessionStorage.getItem('leafcare_token') || ''
  );
  const [currentUser, setCurrentUser] = useState(null);
  const [view, setView] = useState('landing'); // 'landing' | 'dashboard' | 'request-details' | 'messages' | 'calendar'
  const [calendarCaregiverId, setCalendarCaregiverId] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [activeRequestId, setActiveRequestId] = useState(null);
  const [previousView, setPreviousView] = useState('landing');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [oppRefreshKey, setOppRefreshKey] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  }

  async function loadAll(filterKey = activeFilter) {
    try {
      setLoading(true);
      setError('');
      const [healthRes, reqRes, notifRes] = await Promise.all([
        fetch(`${API_BASE}/health`),
        fetch(`${API_BASE}/requests?status=${encodeURIComponent(filterKey)}`),
        fetch(`${API_BASE}/notifications`),
      ]);

      if (!healthRes.ok || !reqRes.ok || !notifRes.ok) {
        throw new Error('Could not reach the LeafCare server.');
      }

      const [healthData, reqData, notifData] = await Promise.all([
        healthRes.json(),
        reqRes.json(),
        notifRes.json(),
      ]);

      setHealth(healthData);
      setRequests(reqData);
      setNotifications(notifData);
    } catch (err) {
      setHealth({ database: 'disconnected' });
      setError(err.message || 'Unable to connect to the backend API.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(activeFilter);
  }, [activeFilter]);

  // Restore remembered session automatically on load
  useEffect(() => {
    if (!sessionToken) return;
    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${sessionToken}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('expired'))))
      .then((data) => {
        setCurrentUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem('leafcare_token');
        sessionStorage.removeItem('leafcare_token');
        setSessionToken('');
        setCurrentUser(null);
      });
  }, [sessionToken]);

  useEffect(() => {
    if (!sessionToken || !currentUser) {
      setUnreadMessages(0);
      return undefined;
    }
    const fetchUnread = () => {
      fetch(`${API_BASE}/messages/conversations`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.totalUnread === 'number') {
            setUnreadMessages(data.totalUnread);
          }
        })
        .catch(() => {});
    };
    fetchUnread();
    const timer = window.setInterval(fetchUnread, 8000);
    return () => window.clearInterval(timer);
  }, [sessionToken, currentUser?.id]);

  function handleAuthenticated({ token, user, rememberMe }) {
    localStorage.removeItem('leafcare_token');
    sessionStorage.removeItem('leafcare_token');
    if (rememberMe) {
      localStorage.setItem('leafcare_token', token);
    } else {
      sessionStorage.setItem('leafcare_token', token);
    }
    setSessionToken(token);
    setCurrentUser(user);
    setView('dashboard');
    showToast(`Signed in as ${user.full_name} (${user.role}).`);
  }

  async function handleLogout() {
    try {
      if (sessionToken) {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
      }
    } finally {
      localStorage.removeItem('leafcare_token');
      sessionStorage.removeItem('leafcare_token');
      setSessionToken('');
      setCurrentUser(null);
      setView('landing');
      showToast('You have been logged out.');
    }
  }

  async function handleToggleNotifs() {
    const next = !showNotifs;
    setShowNotifs(next);
    if (next) {
      try {
        const res = await fetch(`${API_BASE}/notifications`);
        if (res.ok) setNotifications(await res.json());
      } catch {
        // Keep current list
      }
    }
  }

  async function handleMarkNotifRead(id) {
    try {
      const res = await fetch(`${API_BASE}/notifications/${id}/read`, {
        method: 'PATCH',
      });
      if (!res.ok) return;
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
      );
    } catch {
      // Non-fatal
    }
  }

  async function handleMarkAllNotifsRead() {
    try {
      const res = await fetch(`${API_BASE}/notifications/read`, { method: 'POST' });
      if (!res.ok) return;
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      showToast('All notifications marked as read.');
    } catch {
      // Non-fatal
    }
  }

  function validateForm() {
    const next = {};
    if (form.title.trim().length < 4) next.title = 'Please enter a short, clear title.';
    if (!form.family_name.trim()) next.family_name = 'Family name is required.';
    if (!form.schedule.trim()) next.schedule = 'Add a preferred day or time.';
    if (!form.location.trim()) next.location = 'Add a neighborhood or street.';
    if (form.summary.trim().length < 10) next.summary = 'Share a few helpful details (at least 10 characters).';
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      const res = await fetch(`${API_BASE}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error || 'Could not save your request.');
      }

      setForm(INITIAL_FORM);
      setFieldErrors({});
      setCreateOpen(false);
      showToast('Request posted for nearby families.');
      loadAll(activeFilter);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id, newStatus) {
    try {
      setUpdatingStatus(true);
      const res = await fetch(`${API_BASE}/requests/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Unable to update status.');
      const updated = await res.json();
      setSelectedRequest((prev) => (prev?.id === id ? updated : prev));
      showToast(`Status updated to ${newStatus}.`);
      setOppRefreshKey((k) => k + 1);
      loadAll(activeFilter);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleDelete(id) {
    try {
      setUpdatingStatus(true);
      const headers = {};
      if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
      const res = await fetch(`${API_BASE}/requests/${id}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Unable to remove request.');
      }
      setConfirmDelete(false);
      setSelectedRequest(null);
      showToast('Request removed.');
      setOppRefreshKey((k) => k + 1);
      loadAll(activeFilter);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }

  function openRequestPage(req) {
    if (!req?.id) return;
    if (view !== 'request-details') setPreviousView(view);
    setActiveRequestId(req.id);
    setView('request-details');
  }

  function scrollToSection(href) {
    setMobileMenuOpen(false);
    const target = document.querySelector(href);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div id="home">
      {/* Sticky lightly tinted cream navigation bar */}
      <header className="top-nav">
        <div className="top-nav-inner">
          <a
            href="#home"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('#home');
            }}
          >
            <div className="leaf-logo">
              <LeafIcon />
            </div>
            <div>
              <div className="brand-name">LeafCare</div>
              <div className="brand-sub">Neighborhood family support</div>
            </div>
          </a>

          <nav className="nav-links" aria-label="Primary navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="nav-link"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(link.href);
                }}
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              className="nav-link"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
              onClick={() => {
                if (view !== 'safety') setPreviousView(view);
                setView('safety');
              }}
            >
              Safety
            </button>
          </nav>

          <div className="nav-right">
            {currentUser ? (
              <>
                <Button
                  variant={view === 'dashboard' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setView(view === 'dashboard' ? 'landing' : 'dashboard')}
                >
                  {view === 'dashboard' ? 'Home' : 'Dashboard'}
                </Button>
                <Button
                  variant={view === 'messages' ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => {
                    if (view !== 'messages') setPreviousView(view);
                    setView(view === 'messages' ? 'dashboard' : 'messages');
                  }}
                >
                  Messages{unreadMessages > 0 ? ` (${unreadMessages})` : ''}
                </Button>
                <button
                  type="button"
                  className="user-pill"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setProfileOpen(true)}
                  title="View and edit your profile"
                >
                  <span className="user-pill__dot">
                    {currentUser.photo_data ? (
                      <img src={currentUser.photo_data} alt={currentUser.full_name} />
                    ) : (
                      currentUser.full_name[0]?.toUpperCase()
                    )}
                  </span>
                  <span className="db-pill-label">{currentUser.full_name.split(' ')[0]}</span>
                </button>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => setAuthOpen(true)}>
                  Sign in
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setRegisterOpen(true)}
                >
                  Sign up
                </Button>
              </>
            )}

            <div className="db-pill" title="Backend database connection status">
              <span
                className={`db-dot ${health.database === 'connected' ? 'connected' : ''}`}
              />
              <span className="db-pill-label">
                {health.database === 'connected' ? 'DB connected' : 'Offline'}
              </span>
            </div>

            <button
              type="button"
              className="bell-btn"
              onClick={handleToggleNotifs}
              aria-label={`Notifications, ${unreadCount} unread`}
            >
              <BellIcon />
              {unreadCount > 0 && (
                <span className="bell-count" aria-hidden="true">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              className="bell-btn mobile-menu-btn"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              <MenuIcon />
            </button>

            {showNotifs && (
              <div className="notif-panel notif-panel--wide" role="region" aria-label="Notifications">
                <div className="notif-panel__head">
                  <h3>Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}</h3>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      className="link-btn"
                      onClick={handleMarkAllNotifsRead}
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="notif-cat-row" role="tablist" aria-label="Filter notifications">
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'connection', label: 'Connections' },
                    { key: 'request', label: 'Requests' },
                    { key: 'offer', label: 'Offers' },
                    { key: 'status', label: 'Status' },
                    { key: 'message', label: 'Messages' },
                    { key: 'completed', label: 'Completed' },
                  ].map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      role="tab"
                      aria-selected={notifCategory === cat.key}
                      className={`notif-cat-chip ${notifCategory === cat.key ? 'active' : ''}`}
                      onClick={() => setNotifCategory(cat.key)}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="notif-scroll">
                  {(() => {
                    const filtered =
                      notifCategory === 'all'
                        ? notifications
                        : notifications.filter((n) => n.category === notifCategory);
                    if (filtered.length === 0) {
                      return <p className="brand-sub">No updates in this category yet.</p>;
                    }
                    return filtered.map((n) => (
                      <div
                        key={n.id}
                        className={`notif-item ${n.status} ${n.is_read ? 'read' : 'unread'}`}
                      >
                        <div className="notif-title-row">
                          <strong>{n.title}</strong>
                          {!n.is_read && (
                            <button
                              type="button"
                              className="notif-mark-btn"
                              onClick={() => handleMarkNotifRead(n.id)}
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                        <span>{n.message}</span>
                        <div className="notif-meta">
                          <span className="notif-cat-tag">{n.category || 'update'}</span>
                          {n.created_at && (
                            <span>
                              {new Date(n.created_at).toLocaleString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            )}
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="mobile-nav-drawer" aria-label="Mobile navigation">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="mobile-nav-link"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(link.href);
                }}
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              className="mobile-nav-link"
              style={{ border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
              onClick={() => {
                setMobileMenuOpen(false);
                if (view !== 'safety') setPreviousView(view);
                setView('safety');
              }}
            >
              Safety & Privacy
            </button>
          </nav>
        )}
      </header>

      {view === 'safety' ? (
        <SafetyPrivacyPage
          apiBase={API_BASE}
          currentUser={currentUser}
          token={sessionToken}
          onBack={() => setView(previousView || 'landing')}
          onOpenAuth={() => setAuthOpen(true)}
          onNotify={showToast}
        />
      ) : view === 'calendar' && calendarCaregiverId && sessionToken ? (
        <AvailabilityCalendar
          caregiverId={calendarCaregiverId}
          apiBase={API_BASE}
          token={sessionToken}
          onBack={() => setView(previousView || 'landing')}
          onNotify={showToast}
        />
      ) : view === 'messages' && currentUser && sessionToken ? (
        <MessagesPage
          apiBase={API_BASE}
          currentUser={currentUser}
          token={sessionToken}
          onBack={() => setView(previousView || 'dashboard')}
          onUnreadChange={setUnreadMessages}
          onNotify={showToast}
        />
      ) : view === 'request-details' && activeRequestId ? (
        <RequestDetailsPage
          requestId={activeRequestId}
          apiBase={API_BASE}
          currentUser={currentUser}
          token={sessionToken}
          refreshKey={oppRefreshKey}
          onBack={() => setView(previousView || 'landing')}
          onEdit={(req) => {
            setEditingRequest(req);
            setCreateOpen(true);
          }}
          onDeleted={() => {
            setOppRefreshKey((k) => k + 1);
            loadAll(activeFilter);
            setActiveRequestId(null);
            setView(previousView || 'landing');
          }}
          onStatusUpdated={() => {
            setOppRefreshKey((k) => k + 1);
            loadAll(activeFilter);
          }}
          onOpenAuth={() => setAuthOpen(true)}
          onNotify={showToast}
          onReportRequest={(target) => setReportTarget(target)}
          onViewCalendar={(id) => {
            setPreviousView(view);
            setCalendarCaregiverId(id);
            setView('calendar');
          }}
          onReportProfile={(target) => setReportTarget(target)}
        />
      ) : view === 'dashboard' && currentUser && sessionToken ? (
        <RoleDashboard
          user={currentUser}
          token={sessionToken}
          apiBase={API_BASE}
          onLogout={handleLogout}
          onBackHome={() => setView('landing')}
          onEditProfile={() => setProfileOpen(true)}
          onCreateRequest={() => {
            setFieldErrors({});
            setEditingRequest(null);
            setCreateOpen(true);
          }}
          onSelectRequest={openRequestPage}
        />
      ) : (
        <main className="container">
        {/* Welcoming Banner */}
        <section className="welcome-banner">
          <div className="welcome-banner__content">
            <span className="eyebrow">A warmer way for families to help one another</span>
            <h1>Together, We Care</h1>
            <p className="welcome-banner__lead">
              Find trusted everyday support from nearby families—from after-school
              pickups and errands to warm companionship for older loved ones.
            </p>
            <div className="welcome-banner__actions">
              <Button
                variant="primary"
                size="lg"
                onClick={() => setRegisterOpen(true)}
              >
                Get started
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => scrollToSection('#opportunities')}
              >
                Browse listings
              </Button>
            </div>
          </div>

          <div className="welcome-banner__card">
            <div className="welcome-stat">
              <strong>6+</strong>
              <span>Active neighborhood listings</span>
            </div>
            <div className="welcome-stat">
              <strong>4 colours</strong>
              <span>Clear left-strip status cues</span>
            </div>
            <div className="welcome-stat">
              <strong>100%</strong>
              <span>Calm, safety-first guidance</span>
            </div>
          </div>
        </section>

        {/* Soft cream safety notice */}
        <aside className="safety-notice">
          <div className="safety-icon">
            <ShieldIcon />
          </div>
          <div>
            <strong>Safety reminder for families</strong>
            <p>
              Joining the platform does not equal a background check. Please
              verify references, meet in a comfortable setting first, and trust
              your instincts before confirming support.
            </p>
          </div>
        </aside>

        {/* About & Community Benefits */}
        <section id="about" className="page-section">
          <div className="section-heading">
            <span className="eyebrow">About LeafCare</span>
            <h2>Built around warmth, clarity, and neighborly trust</h2>
            <p>
              Life gets full quickly. LeafCare keeps family support simple, calm,
              and transparent so every member knows where a request stands.
            </p>
          </div>

          <div className="benefits-grid">
            {COMMUNITY_BENEFITS.map((benefit) => (
              <Card key={benefit.title} interactive>
                <div className="benefit-card__dot" aria-hidden="true" />
                <h3 className="card-title">{benefit.title}</h3>
                <p className="card-summary" style={{ marginBottom: 0 }}>
                  {benefit.body}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="page-section">
          <div className="section-heading">
            <span className="eyebrow">How It Works</span>
            <h2>Simple steps from first post to everyday support</h2>
          </div>

          <div className="steps-grid">
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div key={item.step} className="step-card">
                <span className="step-number">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Explore Opportunities (search, sort, filter, paginate, respond) */}
        <ExploreOpportunities
          apiBase={API_BASE}
          refreshKey={oppRefreshKey}
          currentUser={currentUser}
          token={sessionToken}
          onCreateRequest={() => {
            setFieldErrors({});
            setEditingRequest(null);
            setCreateOpen(true);
          }}
          onSelectRequest={openRequestPage}
          onOpenAuth={() => setAuthOpen(true)}
          onNotify={showToast}
          onReportRequest={(target) => setReportTarget(target)}
          onViewCalendar={(id) => {
            setPreviousView(view);
            setCalendarCaregiverId(id);
            setView('calendar');
          }}
          onReportProfile={(target) => setReportTarget(target)}
        />

        {/* Explore Caregivers (post, edit, remove offers of help) */}
        <ExploreCaregivers
          apiBase={API_BASE}
          currentUser={currentUser}
          token={sessionToken}
          refreshKey={currentUser?.id || 0}
          onOpenAuth={() => setAuthOpen(true)}
          onNotify={showToast}
          onReportRequest={(target) => setReportTarget(target)}
          onViewCalendar={(id) => {
            setPreviousView(view);
            setCalendarCaregiverId(id);
            setView('calendar');
          }}
          onReportProfile={(target) => setReportTarget(target)}
        />

        {/* Community Directory (public profiles with private contact hidden) */}
        <CommunityDirectory
          apiBase={API_BASE}
          refreshKey={currentUser?.id || 0}
          currentUser={currentUser}
          token={sessionToken}
          onOpenAuth={() => setAuthOpen(true)}
          onNotify={showToast}
          onReportRequest={(target) => setReportTarget(target)}
          onViewCalendar={(id) => {
            setPreviousView(view);
            setCalendarCaregiverId(id);
            setView('calendar');
          }}
          onReportProfile={(target) => setReportTarget(target)}
        />

        {/* Testimonials */}
        <section className="page-section">
          <div className="section-heading">
            <span className="eyebrow">Community Voices</span>
            <h2>Stories from nearby families</h2>
          </div>

          <div className="testimonials-grid">
            {TESTIMONIALS.map((item) => (
              <div key={item.name} className="testimonial-card">
                <p className="testimonial-quote">“{item.quote}”</p>
                <div className="testimonial-author">
                  <strong>{item.name}</strong>
                  <span>{item.role}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
        </main>
      )}

      {/* Footer with Contact Details */}
      <footer id="contact" className="site-footer">
        <div className="site-footer__inner">
          <div className="footer-brand">
            <div className="brand">
              <div className="leaf-logo">
                <LeafIcon />
              </div>
              <div>
                <div className="brand-name">LeafCare</div>
                <div className="brand-sub">Together, We Care</div>
              </div>
            </div>
            <p className="footer-note">
              A warm community platform connecting families with local support.
              Joining does not equal a background check—please verify references
              independently.
            </p>
          </div>

          <div className="footer-col">
            <h4>Explore</h4>
            <ul>
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection(link.href);
                    }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h4>Contact Details</h4>
            <ul className="footer-contact">
              <li>Email: hello@leafcare.community</li>
              <li>Phone: +1 (555) 234-5678</li>
              <li>Hours: Mon–Sat, 8:00 AM – 7:00 PM</li>
              <li>Hub: 42 Greenwood Lane, Community Center</li>
            </ul>
          </div>
        </div>
        <div className="site-footer__bottom">
          © 2026 LeafCare Community. Built with care for neighborhood families.
        </div>
      </footer>

      {/* Create / Edit Childcare Request Modal with Confirmation Step */}
      <RequestFormModal
        open={createOpen}
        editingRequest={editingRequest}
        currentUser={currentUser}
        token={sessionToken}
        apiBase={API_BASE}
        onClose={() => {
          setCreateOpen(false);
          setEditingRequest(null);
        }}
        onSaved={(_saved, isEdit) => {
          showToast(isEdit ? 'Childcare request updated.' : 'Childcare request posted!');
          setOppRefreshKey((k) => k + 1);
          loadAll(activeFilter);
        }}
      />

      {/* Request Details Modal / Bottom Sheet */}
      <Modal
        open={Boolean(selectedRequest)}
        title={selectedRequest?.title || 'Request details'}
        subtitle={selectedRequest ? `${selectedRequest.category} · ${selectedRequest.family_name}` : ''}
        onClose={() => {
          setSelectedRequest(null);
          setConfirmDelete(false);
        }}
        footer={
          selectedRequest && (() => {
            const canModify =
              currentUser &&
              (currentUser.id === selectedRequest.owner_id || currentUser.role === 'admin');
            return (
              <>
                {canModify && !confirmDelete && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditingRequest(selectedRequest);
                        setSelectedRequest(null);
                        setCreateOpen(true);
                      }}
                    >
                      Edit post
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setConfirmDelete(true)}
                    >
                      Delete
                    </Button>
                  </>
                )}
                {canModify && confirmDelete && (
                  <>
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
                      onClick={() => handleDelete(selectedRequest.id)}
                    >
                      Confirm delete
                    </Button>
                  </>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSelectedRequest(null);
                    setConfirmDelete(false);
                  }}
                >
                  Close
                </Button>
              </>
            );
          })()
        }
      >
        {selectedRequest && (
          <>
            <span className={`status-badge ${selectedRequest.status}`}>
              {selectedRequest.status}
            </span>
            <p className="card-summary" style={{ marginTop: 12 }}>
              {selectedRequest.summary}
            </p>
            <div className="detail-grid">
              <div className="detail-item">
                <span>Family</span>
                <strong>{selectedRequest.family_name}</strong>
              </div>
              <div className="detail-item">
                <span>Schedule</span>
                <strong>{selectedRequest.schedule}</strong>
              </div>
              <div className="detail-item">
                <span>Neighbourhood</span>
                <strong>{selectedRequest.location}</strong>
              </div>
              {selectedRequest.num_children > 0 && (
                <div className="detail-item">
                  <span>Children</span>
                  <strong>{selectedRequest.num_children}</strong>
                </div>
              )}
              {selectedRequest.age_range && (
                <div className="detail-item">
                  <span>Age range</span>
                  <strong>{selectedRequest.age_range}</strong>
                </div>
              )}
            </div>
            {selectedRequest.special_notes && (
              <div className="confirm-notes" style={{ marginBottom: 14 }}>
                <span>Special notes</span>
                <p>{selectedRequest.special_notes}</p>
              </div>
            )}
            <SelectField
              id="detail-status"
              label="Update status"
              options={STATUS_OPTIONS}
              value={selectedRequest.status}
              disabled={updatingStatus}
              onChange={(e) => handleStatusChange(selectedRequest.id, e.target.value)}
            />
          </>
        )}
      </Modal>

      <RegisterModal
        open={registerOpen}
        apiBase={API_BASE}
        onClose={() => setRegisterOpen(false)}
        onRegistered={(user, token) => {
          if (token) {
            handleAuthenticated({ token, user, rememberMe: true });
          } else {
            setCurrentUser(user);
            showToast(`Welcome to LeafCare, ${user.full_name}!`);
          }
          loadAll(activeFilter);
        }}
      />

      <AuthModal
        open={authOpen}
        apiBase={API_BASE}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <ProfileModal
        open={profileOpen}
        user={currentUser}
        token={sessionToken}
        apiBase={API_BASE}
        onClose={() => setProfileOpen(false)}
        onUpdated={(updatedUser) => {
          setCurrentUser(updatedUser);
          showToast('Your profile has been saved.');
        }}
      />

      <ReportModal
        open={Boolean(reportTarget)}
        target={reportTarget}
        token={sessionToken}
        apiBase={API_BASE}
        onClose={() => setReportTarget(null)}
        onReported={(msg) => {
          showToast(msg);
          setOppRefreshKey((k) => k + 1);
        }}
      />

      <Toast
        message={toast?.message}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
