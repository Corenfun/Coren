import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { PlusIcon } from '@/components/Icons';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  children?: ReactNode;
}

export function Button({
  variant = 'primary',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  if (variant === 'primary') {
    return (
      <button
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`focus-ring group relative inline-flex items-center justify-between gap-3 overflow-hidden rounded-pill bg-ink font-semibold uppercase tracking-[0.09em] text-ink-on-gold transition-[transform,opacity] duration-std ease-coren-out active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
        style={{
          height: 'clamp(40px, calc(44 * var(--u)), 48px)',
          padding: '0 8px 0 22px',
          fontSize: 'clamp(11px, calc(12 * var(--u)), 13px)',
        }}
        {...props}
      >
        <span className={loading ? 'opacity-0' : 'opacity-100'}>{children}</span>
        <span
          aria-hidden="true"
          className={`inline-flex shrink-0 items-center justify-center rounded-full text-ink-on-gold transition-transform duration-std ease-coren-out group-hover:rotate-90 ${
            loading ? 'opacity-0' : 'opacity-100'
          }`}
          style={{
            width: 'clamp(28px, calc(30 * var(--u)), 34px)',
            height: 'clamp(28px, calc(30 * var(--u)), 34px)',
            background: 'var(--disc-grad)',
          }}
        >
          <PlusIcon size={14} />
        </span>
        {loading ? (
          <span
            aria-hidden="true"
            className="coren-btn-loading-bar absolute bottom-0 left-0 h-[1px] w-1/2 bg-gold"
          />
        ) : null}
      </button>
    );
  }

  if (variant === 'secondary') {
    return (
      <button
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`focus-ring relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-pill border border-[rgba(231,189,100,0.18)] bg-[rgba(40,36,32,0.82)] font-semibold uppercase tracking-[0.09em] text-ink transition-[border-color,transform,opacity] duration-std ease-coren-out hover:border-[rgba(231,189,100,0.4)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
        style={{
          height: 'clamp(40px, calc(44 * var(--u)), 48px)',
          padding: '0 20px',
          fontSize: 'clamp(11px, calc(12 * var(--u)), 13px)',
        }}
        {...props}
      >
        <span className={loading ? 'opacity-0' : 'opacity-100'}>{children}</span>
        {loading ? (
          <span
            aria-hidden="true"
            className="coren-btn-loading-bar absolute bottom-0 left-0 h-[1px] w-1/2 bg-gold"
          />
        ) : null}
      </button>
    );
  }

  if (variant === 'icon') {
    return (
      <button
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`focus-ring relative inline-flex items-center justify-center overflow-hidden rounded-full border border-line bg-surface-2 text-ink transition-[border-color,background-color,transform,opacity] duration-micro ease-coren-out hover:border-line-strong hover:bg-surface-3 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
        style={{
          width: 'calc(38 * var(--u))',
          height: 'calc(38 * var(--u))',
        }}
        {...props}
      >
        <span className={loading ? 'opacity-0' : 'opacity-100'}>{children}</span>
        {loading ? (
          <span
            aria-hidden="true"
            className="coren-btn-loading-bar absolute bottom-0 left-0 h-[1px] w-1/2 bg-gold"
          />
        ) : null}
      </button>
    );
  }

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`focus-ring relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-pill bg-transparent font-semibold uppercase tracking-[0.09em] text-ink-muted transition-[color,background-color,transform,opacity] duration-micro ease-coren-out hover:bg-surface-2 hover:text-ink active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
      style={{
        height: 'calc(38 * var(--u))',
        padding: '0 calc(14 * var(--u))',
        fontSize: 'calc(12 * var(--u))',
      }}
      {...props}
    >
      <span className={loading ? 'opacity-0' : 'opacity-100'}>{children}</span>
      {loading ? (
        <span
          aria-hidden="true"
          className="coren-btn-loading-bar absolute bottom-0 left-0 h-[1px] w-1/2 bg-gold"
        />
      ) : null}
    </button>
  );
}
