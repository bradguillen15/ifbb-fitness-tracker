interface TextFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
}

const fieldClass =
  "h-11 rounded-[10px] border bg-surface px-3 lg:bg-bg text-[14px] text-text font-[inherit]";

/** Labeled text input with an inline error, shared by the account forms. */
export function TextField({ id, label, error, hint, className, ...input }: TextFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[12px] text-muted">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${fieldClass} ${error ? "border-negative" : "border-border"} ${className ?? ""}`}
        {...input}
      />
      {error ? (
        <span id={`${id}-error`} role="alert" className="text-[12px] text-negative">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="text-[12px] text-muted">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
