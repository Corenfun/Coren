import { useId } from 'react';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, disabled = false }: ToggleProps) {
  const id = useId();

  return (
    <div className="inline-flex items-center gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => {
          onChange(!checked);
        }}
        className={`focus-ring relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill border transition-colors duration-micro ease-coren-out disabled:cursor-not-allowed disabled:opacity-45 ${
          checked
            ? 'border-gold bg-[rgba(231,189,100,0.22)]'
            : 'border-line bg-surface-2 hover:border-line-strong'
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-4 w-4 rounded-full transition-transform duration-micro ease-coren-out ${
            checked ? 'translate-x-6 bg-gold' : 'translate-x-1 bg-ink-muted'
          }`}
        />
      </button>
      {label ? (
        <label
          htmlFor={id}
          className={`text-xs ${disabled ? 'cursor-not-allowed text-ink-faint' : 'cursor-pointer text-ink-muted'}`}
        >
          {label}
        </label>
      ) : null}
    </div>
  );
}
