import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
  hint?: string;
  trailing?: ReactNode;
  loading?: boolean;
}

export function Input({
  label,
  error = null,
  hint,
  trailing,
  loading = false,
  disabled = false,
  id,
  className = '',
  ...props
}: InputProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hasError = Boolean(error);

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={inputId} className="block text-xs font-medium tracking-wide text-ink-muted">
          {label}
        </label>
      ) : null}
      <div className="relative flex items-center">
        <input
          id={inputId}
          disabled={disabled || loading}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? errorId : undefined}
          className={`focus-ring w-full rounded-md border bg-surface-2 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-faint transition-colors duration-micro disabled:cursor-not-allowed disabled:opacity-45 ${
            hasError
              ? 'border-status-danger'
              : 'border-line hover:border-line-strong focus:border-gold'
          } ${trailing ? 'pr-10' : ''} ${className}`}
          {...props}
        />
        {trailing ? (
          <span className="pointer-events-none absolute right-3 text-ink-muted">{trailing}</span>
        ) : null}
        {loading ? (
          <span
            aria-hidden="true"
            className="coren-btn-loading-bar absolute bottom-0 left-0 h-[1px] w-1/2 bg-gold"
          />
        ) : null}
      </div>
      {hasError ? (
        <p id={errorId} role="alert" className="text-xs text-status-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-faint">{hint}</p>
      ) : null}
    </div>
  );
}
