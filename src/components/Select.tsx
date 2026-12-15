import { useId, type SelectHTMLAttributes } from 'react';
import { ChevronDownIcon } from '@/components/Icons';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: readonly SelectOption[];
  error?: string | null;
}

export function Select({
  label,
  options,
  error = null,
  disabled = false,
  id,
  className = '',
  ...props
}: SelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const errorId = `${selectId}-error`;
  const hasError = Boolean(error);

  return (
    <div className="space-y-1.5">
      {label ? (
        <label
          htmlFor={selectId}
          className="block text-xs font-medium tracking-wide text-ink-muted"
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={selectId}
          disabled={disabled}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? errorId : undefined}
          className={`focus-ring w-full appearance-none rounded-md border bg-surface-2 py-2.5 pl-3.5 pr-10 text-sm text-ink transition-colors duration-micro disabled:cursor-not-allowed disabled:opacity-45 ${
            hasError
              ? 'border-status-danger'
              : 'border-line hover:border-line-strong focus:border-gold'
          } ${className}`}
          {...props}
        >
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              className="bg-surface text-ink"
            >
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon
          size={16}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
        />
      </div>
      {hasError ? (
        <p id={errorId} role="alert" className="text-xs text-status-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
