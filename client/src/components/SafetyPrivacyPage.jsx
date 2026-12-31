import { useEffect, useState } from 'react';
import { Button, Card, SelectField } from './ui';

const SAFETY_GUIDELINES = [
  {
    title: 'Joining does not equal a background check',
    body: 'Creating an account or displaying a profile does not replace independent criminal, identity, or reference checks. Only members reviewed by administrators display a Verified badge.',
  },
  {
    title: "Children's personal information is never public",
    body: "Do not post children's full names, school names, photos, or medical details in public requests. Share only age range and general help needed.",
  },
  {
    title: 'Exact addresses stay private',
    body: 'Listings display only a neighbourhood or general street area. Share exact home addresses privately only after confirming a match and meeting first.',
  },
  {
    title: 'Meet first & verify references',
    body: 'Arrange a daytime video call or coffee chat in a comfortable public place and speak directly with at least two personal references before confirming childcare.',
  },
  {
    title: 'Explicit consent before sharing contact details',
    body: 'Your email address and phone number are always hidden in the public directory and only shared when you explicitly opt in.',
  },
  {
    title: 'Report suspicious activity or block anyone',
    body: 'Use the Report button on any suspicious profile or request, or block a user immediately to stop all connections and private messages.',
  },
];

export function SafetyPrivacyPage({
  apiBase,
  currentUser = null,
  token = '',
  onBack,
  onOpenAuth,
  onNotify,
}) {
  const [settings, setSettings] = useState({
    show_in_directory: true,
    share_contact_consent: false,
    allow_messages_from: 'connected',
  });
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [saving, setSaving] = useState(false);

  async function loadPrivacyAndBlocks() {
    if (!token || !currentUser) return;
    try {
      const [privRes, blockRes] = await Promise.all([
        fetch(`${apiBase}/privacy`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${apiBase}/blocks`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (privRes.ok) {
        const priv = await privRes.json();
        setSettings(priv);
      }
      if (blockRes.ok) {
        const blk = await blockRes.json();
        setBlockedUsers(blk.blocked || []);
      }
    } catch {
      // Non-fatal
    }
  }

  useEffect(() => {
    loadPrivacyAndBlocks();
  }, [token, currentUser?.id]);

  async function handleSavePrivacy(event) {
    event.preventDefault();
    try {
      setSaving(true);
      const res = await fetch(`${apiBase}/privacy`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(data.error || 'Could not save privacy settings.', 'error');
        return;
      }
      onNotify?.('Privacy settings saved.');
    } finally {
      setSaving(false);
    }
  }

  async function handleUnblock(blockedId, name) {
    const res = await fetch(`${apiBase}/blocks/${blockedId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setBlockedUsers((prev) => prev.filter((u) => u.blocked_id !== blockedId));
      onNotify?.(`${name} has been unblocked.`);
    }
  }

  return (
    <section className="container">
      <div className="dashboard-header" style={{ marginBottom: 18 }}>
        <div>
          <span className="eyebrow">Safety & Privacy</span>
          <h1>Keeping every family protected</h1>
          <p className="hero-sub">
            Clear community guidelines, contact-sharing consent controls, and tools
            to keep children&apos;s personal details and exact addresses private.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onBack}>
          ← Back
        </Button>
      </div>

      {/* Prominent Children & Address Privacy Reminder */}
      <aside className="safety-notice" style={{ marginBottom: 24 }}>
        <div>
          <strong>Children&apos;s personal info & exact addresses are never shown publicly</strong>
          <p>
            LeafCare hides emails, phone numbers, children&apos;s full names, and house
            numbers from all public pages. Only general neighbourhood areas appear
            until you explicitly consent and confirm a match.
          </p>
        </div>
      </aside>

      {/* Safety Guidelines Grid */}
      <h2 className="dash-section-title">Safety guidelines</h2>
      <div className="request-grid" style={{ marginBottom: 30 }}>
        {SAFETY_GUIDELINES.map((item) => (
          <Card key={item.title}>
            <div className="benefit-card__dot" aria-hidden="true" />
            <h3 className="card-title">{item.title}</h3>
            <p className="card-summary" style={{ marginBottom: 0 }}>
              {item.body}
            </p>
          </Card>
        ))}
      </div>

      {/* Privacy Settings & Consent + Blocked Users */}
      <div className="parent-layout">
        <div className="side-panel">
          <h3>Privacy settings & contact consent</h3>
          {!currentUser ? (
            <div>
              <p className="brand-sub" style={{ marginBottom: 12 }}>
                Sign in to manage your directory visibility, contact-sharing consent,
                and messaging preferences.
              </p>
              <Button variant="primary" size="sm" onClick={onOpenAuth}>
                Sign in
              </Button>
            </div>
          ) : (
            <form className="privacy-form" onSubmit={handleSavePrivacy}>
              <label className="privacy-toggle">
                <input
                  type="checkbox"
                  checked={settings.show_in_directory}
                  onChange={(e) =>
                    setSettings({ ...settings, show_in_directory: e.target.checked })
                  }
                />
                <div>
                  <strong>Show my profile in the Community Directory</strong>
                  <span>Turn off to hide your profile from public directory searches.</span>
                </div>
              </label>

              <label className="privacy-toggle">
                <input
                  type="checkbox"
                  checked={settings.share_contact_consent}
                  onChange={(e) =>
                    setSettings({ ...settings, share_contact_consent: e.target.checked })
                  }
                />
                <div>
                  <strong>Consent before sharing contact details</strong>
                  <span>
                    Allow my email and phone number to be shared only with accepted
                    connections or confirmed childcare exchanges.
                  </span>
                </div>
              </label>

              <SelectField
                id="priv-msgs"
                label="Who can send me private messages?"
                options={[
                  { value: 'connected', label: 'Connected members & exchange partners' },
                  { value: 'exchange_only', label: 'Accepted childcare exchange partners only' },
                ]}
                value={settings.allow_messages_from}
                onChange={(e) =>
                  setSettings({ ...settings, allow_messages_from: e.target.value })
                }
              />

              <div>
                <Button variant="primary" type="submit" isLoading={saving}>
                  Save privacy settings
                </Button>
              </div>
            </form>
          )}
        </div>

        <aside className="side-panel">
          <h3>Blocked users ({blockedUsers.length})</h3>
          {!currentUser ? (
            <p className="brand-sub">Sign in to view or manage blocked members.</p>
          ) : blockedUsers.length === 0 ? (
            <p className="brand-sub">You haven&apos;t blocked any users.</p>
          ) : (
            <div className="update-list">
              {blockedUsers.map((user) => (
                <div key={user.id} className="update-item cancelled">
                  <div className="notif-title-row">
                    <strong>{user.full_name}</strong>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleUnblock(user.blocked_id, user.full_name)}
                    >
                      Unblock
                    </Button>
                  </div>
                  <span>{user.role} · {user.neighbourhood}</span>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
