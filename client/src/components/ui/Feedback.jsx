export function LoadingSkeleton({ count = 4 }) {
  return (
    <div className="request-grid" aria-busy="true" aria-label="Loading requests">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="ui-skeleton-card">
          <div className="ui-skeleton-strip" />
          <div className="ui-skeleton-body">
            <div className="ui-skeleton-row">
              <span className="ui-skeleton ui-skeleton--pill" />
              <span className="ui-skeleton ui-skeleton--short" />
            </div>
            <span className="ui-skeleton ui-skeleton--title" />
            <span className="ui-skeleton ui-skeleton--line" />
            <span className="ui-skeleton ui-skeleton--line ui-skeleton--narrow" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title = 'Nothing here just yet',
  message = 'Try clearing your filter or posting a new request for nearby families.',
  action = null,
}) {
  return (
    <div className="ui-state ui-state--empty" role="status">
      <div className="ui-state__icon ui-state__icon--empty" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path
            d="M5 19c8 0 14-5.5 14-14-8.5 0-14 6-14 14Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5 19c2.5-3.5 5.5-6.5 9-9"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <h3 className="ui-state__title">{title}</h3>
      <p className="ui-state__message">{message}</p>
      {action && <div className="ui-state__action">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'We could not load this right now',
  message = 'Please check that the LeafCare server is running and try again.',
  action = null,
}) {
  return (
    <div className="ui-state ui-state--error" role="alert">
      <div className="ui-state__icon ui-state__icon--error" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
          <path d="M12 8v5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="12" cy="16.2" r="1" fill="currentColor" />
        </svg>
      </div>
      <h3 className="ui-state__title">{title}</h3>
      <p className="ui-state__message">{message}</p>
      {action && <div className="ui-state__action">{action}</div>}
    </div>
  );
}

export function Toast({ message, tone = 'success', onDismiss }) {
  if (!message) return null;
  return (
    <div className={`ui-toast ui-toast--${tone}`} role="status" aria-live="polite">
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          className="ui-toast__close"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          ×
        </button>
      )}
    </div>
  );
}
