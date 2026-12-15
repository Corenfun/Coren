import type { ReactNode } from 'react';

export type ChipTone = 'neutral' | 'gold' | 'ok' | 'warn' | 'danger';

export interface ChipProps {
  children: ReactNode;
  tone?: ChipTone;
  dot?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<ChipTone, { wrap: string; dot: string }> = {
  neutral: {
    wrap: 'border-line bg-surface-2 text-ink-muted',
    dot: 'bg-ink-muted',
  },
  gold: {
    wrap: 'border-line-strong bg-[rgba(231,189,100,0.1)] text-gold-hi',
    dot: 'bg-gold',
  },
  ok: {
    wrap: 'border-[rgba(127,209,160,0.28)] bg-[rgba(127,209,160,0.08)] text-status-ok',
    dot: 'bg-status-ok',
  },
  warn: {
    wrap: 'border-[rgba(231,166,74,0.28)] bg-[rgba(231,166,74,0.08)] text-status-warn',
    dot: 'bg-status-warn',
  },
  danger: {
    wrap: 'border-[rgba(224,104,90,0.3)] bg-[rgba(224,104,90,0.08)] text-status-danger',
    dot: 'bg-status-danger',
  },
};

export function Chip({ children, tone = 'neutral', dot = false, className = '' }: ChipProps) {
  const styles = TONE_CLASSES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 font-mono uppercase tracking-[0.06em] ${styles.wrap} ${className}`}
      style={{
        height: 'calc(22 * var(--u))',
        fontSize: 'calc(11 * var(--u))',
      }}
    >
      {dot ? (
        tone === 'ok' ? (
          <svg
            aria-hidden="true"
            width="10"
            height="10"
            viewBox="0 0 12 12"
            fill="none"
            className="shrink-0"
          >
            <path
              d="M2.5 6.5L5 9L9.5 3.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : tone === 'danger' ? (
          <svg
            aria-hidden="true"
            width="10"
            height="10"
            viewBox="0 0 12 12"
            fill="none"
            className="shrink-0"
          >
            <path
              d="M3 3L9 9M9 3L3 9"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        ) : tone === 'warn' ? (
          <svg
            aria-hidden="true"
            width="10"
            height="10"
            viewBox="0 0 12 12"
            fill="none"
            className="shrink-0"
          >
            <path
              d="M6 3V6.5M6 9H6.01"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
        )
      ) : null}
      <span>{children}</span>
    </span>
  );
}
