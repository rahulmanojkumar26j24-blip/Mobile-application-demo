import { useEffect, useRef, useState } from 'react';
import { Button, EmptyState, ErrorState, LoadingSkeleton } from './ui';

function formatMsgTime(iso) {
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

export function MessagesPage({
  apiBase,
  currentUser,
  token,
  onBack,
  onUnreadChange,
  onNotify,
}) {
  const [conversations, setConversations] = useState([]);
  const [activePartnerId, setActivePartnerId] = useState(null);
  const [activePartner, setActivePartner] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  async function loadConversations({ silent = false } = {}) {
    try {
      if (!silent) {
        setLoadingList(true);
        setError('');
      }
      const res = await fetch(`${apiBase}/messages/conversations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not load conversations.');
      const list = data.conversations || [];
      setConversations(list);
      onUnreadChange?.(data.totalUnread || 0);
      if (!activePartnerId && list.length > 0 && !silent) {
        setActivePartnerId(list[0].partner.id);
      }
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoadingList(false);
    }
  }

  async function loadThread(partnerId, { silent = false } = {}) {
    if (!partnerId) return;
    try {
      if (!silent) setLoadingThread(true);
      const res = await fetch(`${apiBase}/messages/${partnerId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (!silent) onNotify?.(data.error || 'Cannot open this conversation.', 'error');
        return;
      }
      setActivePartner(data.partner || null);
      setMessages(data.messages || []);
      // Refresh list to clear unread badge
      loadConversations({ silent: true });
    } catch {
      if (!silent) onNotify?.('Could not reach the LeafCare server.', 'error');
    } finally {
      if (!silent) setLoadingThread(false);
    }
  }

  useEffect(() => {
    loadConversations();
    const timer = window.setInterval(() => {
      loadConversations({ silent: true });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [token]);

  useEffect(() => {
    if (!activePartnerId) return undefined;
    loadThread(activePartnerId);
    const timer = window.setInterval(() => {
      loadThread(activePartnerId, { silent: true });
    }, 4000);
    return () => window.clearInterval(timer);
  }, [activePartnerId, token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !activePartnerId) return;

    try {
      setSending(true);
      const res = await fetch(`${apiBase}/messages/${activePartnerId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify?.(data.error || 'Could not send message.', 'error');
        return;
      }
      setDraft('');
      setMessages((prev) => [...prev, data]);
      loadConversations({ silent: true });
    } catch {
      onNotify?.('Could not reach the LeafCare server.', 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="container msg-page">
      <div className="dashboard-header" style={{ marginBottom: 16 }}>
        <div>
          <span className="eyebrow">Private Messages</span>
          <h1>Conversations</h1>
          <p className="hero-sub">
            Open only to connected members or people sharing an accepted childcare exchange.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={onBack}>
          ← Back
        </Button>
      </div>

      {loadingList ? (
        <LoadingSkeleton count={2} />
      ) : error ? (
        <ErrorState
          message={error}
          action={
            <Button variant="secondary" onClick={() => loadConversations()}>
              Try again
            </Button>
          }
        />
      ) : conversations.length === 0 ? (
        <EmptyState
          title="No private conversations yet"
          message="Connect with a member in the Community Directory or accept a childcare exchange to unlock private messaging."
          action={
            <Button variant="primary" onClick={onBack}>
              Explore community
            </Button>
          }
        />
      ) : (
        <div className="chat-shell">
          {/* Conversation List */}
          <aside className="chat-sidebar" aria-label="Conversation list">
            {conversations.map(({ partner, lastMessage, unreadCount }) => {
              const initials = (partner.full_name || 'M')
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0].toUpperCase())
                .join('');
              const isSelected = activePartnerId === partner.id;

              return (
                <button
                  key={partner.id}
                  type="button"
                  className={`chat-conv-item ${isSelected ? 'active' : ''}`}
                  onClick={() => setActivePartnerId(partner.id)}
                >
                  <div className="dir-avatar" style={{ width: 42, height: 42 }}>
                    {partner.photo_data ? (
                      <img src={partner.photo_data} alt={partner.full_name} />
                    ) : (
                      <span>{initials}</span>
                    )}
                  </div>
                  <div className="chat-conv-meta">
                    <div className="chat-conv-top">
                      <strong>{partner.full_name}</strong>
                      {unreadCount > 0 && (
                        <span className="chat-unread-badge" aria-label={`${unreadCount} unread`}>
                          {unreadCount}
                        </span>
                      )}
                    </div>
                    <span className="chat-conv-preview">
                      {lastMessage ? lastMessage.body : 'Start your conversation'}
                    </span>
                    {lastMessage && (
                      <span className="chat-conv-time">
                        {formatMsgTime(lastMessage.created_at)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Active Chat Thread */}
          <div className="chat-thread">
            <div className="chat-thread__head">
              <div>
                <strong>{activePartner?.full_name || 'Select a conversation'}</strong>
                {activePartner && (
                  <span className="brand-sub" style={{ display: 'block' }}>
                    {activePartner.role} · {activePartner.neighbourhood}
                  </span>
                )}
              </div>
              <span className="dir-verify-pill">Private & protected</span>
            </div>

            <div className="chat-messages">
              {loadingThread ? (
                <p className="brand-sub">Loading messages...</p>
              ) : messages.length === 0 ? (
                <p className="brand-sub" style={{ textAlign: 'center', marginTop: 40 }}>
                  Say hello! Remember not to share sensitive financial or home details until you meet.
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender_id === currentUser.id;
                  return (
                    <div
                      key={msg.id}
                      className={`chat-bubble-row ${isMine ? 'mine' : 'theirs'}`}
                    >
                      <div className={`chat-bubble ${isMine ? 'mine' : 'theirs'}`}>
                        <p>{msg.body}</p>
                        <span className="chat-time">{formatMsgTime(msg.created_at)}</span>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form className="chat-composer" onSubmit={handleSend}>
              <input
                type="text"
                className="ui-input"
                placeholder="Write a warm, respectful message..."
                aria-label="Message text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <Button
                variant="primary"
                type="submit"
                isLoading={sending}
                disabled={!draft.trim() || !activePartnerId}
              >
                Send
              </Button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
