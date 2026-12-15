export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  disabled?: boolean;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  disabled = false,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex rounded-pill border border-line bg-surface-2 p-1"
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        const optDisabled = disabled || Boolean(opt.disabled);
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={optDisabled}
            onClick={() => {
              onChange(opt.value);
            }}
            className={`focus-ring rounded-pill px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.09em] transition-colors duration-micro ease-coren-out disabled:cursor-not-allowed disabled:opacity-40 ${
              selected ? 'bg-gold text-ink-on-gold' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
