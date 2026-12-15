import { useId } from 'react';

export interface SliderProps {
  label?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export function Slider({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  disabled = false,
  onChange,
}: SliderProps) {
  const id = useId();
  const span = max - min;
  const pct = span > 0 ? Math.min(100, Math.max(0, ((value - min) / span) * 100)) : 0;

  return (
    <div className="space-y-2">
      {label ? (
        <div className="flex items-center justify-between text-xs">
          <label htmlFor={id} className="font-medium tracking-wide text-ink-muted">
            {label}
          </label>
          <span className="type-mono text-ink">
            {value}
            {unit ? ` ${unit}` : ''}
          </span>
        </div>
      ) : null}
      <div className="relative flex h-5 items-center">
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-surface-3">
          <div className="h-full bg-gold" style={{ width: `${String(pct)}%` }} />
        </div>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => {
            onChange(Number(e.target.value));
          }}
          className="focus-ring absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent accent-gold disabled:cursor-not-allowed disabled:opacity-45"
        />
      </div>
    </div>
  );
}
