function FieldShell({ id, label, hint, error, full = false, children }) {
  return (
    <div className={`ui-field ${full ? 'ui-field--full' : ''} ${error ? 'ui-field--error' : ''}`}>
      {label && (
        <label className="ui-field__label" htmlFor={id}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <span className="ui-field__error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="ui-field__hint">{hint}</span>
      ) : null}
    </div>
  );
}

export function TextField({ id, label, hint, error, full, ...props }) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} full={full}>
      <input
        id={id}
        className="ui-input"
        aria-invalid={Boolean(error)}
        {...props}
      />
    </FieldShell>
  );
}

export function TextAreaField({ id, label, hint, error, full = true, rows = 3, ...props }) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} full={full}>
      <textarea
        id={id}
        rows={rows}
        className="ui-input ui-textarea"
        aria-invalid={Boolean(error)}
        {...props}
      />
    </FieldShell>
  );
}

export function SelectField({ id, label, hint, error, full, options = [], ...props }) {
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} full={full}>
      <select
        id={id}
        className="ui-input ui-select"
        aria-invalid={Boolean(error)}
        {...props}
      >
        {options.map((opt) =>
          typeof opt === 'string' ? (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ) : (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          )
        )}
      </select>
    </FieldShell>
  );
}
