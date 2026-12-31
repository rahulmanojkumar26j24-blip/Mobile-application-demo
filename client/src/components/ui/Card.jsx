export function Card({
  status = null,
  interactive = false,
  className = '',
  children,
  ...props
}) {
  const classes = [
    'ui-card',
    interactive ? 'ui-card--interactive' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      className={classes}
      data-status={status || undefined}
      {...props}
    >
      {status && <div className="ui-card__strip" aria-hidden="true" />}
      <div className="ui-card__content">{children}</div>
    </article>
  );
}
