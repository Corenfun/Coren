import type { ReactNode } from 'react';

export interface EyebrowProps {
  children: ReactNode;
  className?: string;
}

export function Eyebrow({ children, className = '' }: EyebrowProps) {
  return (
    <span className={`inline-flex items-center u-gap-8 type-eyebrow ${className}`}>
      <svg
        viewBox="0 0 14 14"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
        style={{ width: 'calc(14 * var(--u))', height: 'calc(14 * var(--u))' }}
      >
        <circle cx="7" cy="7" r="5.25" stroke="var(--gold)" strokeWidth="1.5" />
        <circle cx="8.6" cy="5.4" r="1.5" fill="var(--gold)" />
      </svg>
      <span>{children}</span>
    </span>
  );
}
