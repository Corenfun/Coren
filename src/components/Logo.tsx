import { SITE } from '@/config/site';

export type LogoSize = 'nav' | 'hero' | 'footer';

export interface LogoProps {
  size?: LogoSize;
  showWordmark?: boolean;
  className?: string;
}

const SIZE_CONFIG: Record<LogoSize, { px: number; styleSize: string; src: string }> = {
  nav: {
    px: 28,
    styleSize: 'clamp(24px, calc(28 * var(--u)), 32px)',
    src: '/brand/coren-mark-64.png',
  },
  hero: {
    px: 44,
    styleSize: 'calc(44 * var(--u))',
    src: '/brand/coren-mark-192.png',
  },
  footer: {
    px: 56,
    styleSize: 'calc(56 * var(--u))',
    src: '/brand/coren-mark-192.png',
  },
};

export function Logo({ size = 'nav', showWordmark = true, className = '' }: LogoProps) {
  const cfg = SIZE_CONFIG[size];

  return (
    <span className={`group inline-flex items-center u-gap-8 text-ink ${className}`}>
      <span
        className="logo-ring-glow metal relative inline-flex shrink-0 items-center justify-center rounded-full"
        style={{ width: cfg.styleSize, height: cfg.styleSize }}
      >
        <img
          src={cfg.src}
          srcSet="/brand/coren-mark-64.png 64w, /brand/coren-mark-192.png 192w, /brand/coren-mark-512.png 512w"
          sizes={`${String(cfg.px)}px`}
          width={cfg.px}
          height={cfg.px}
          alt={showWordmark ? '' : SITE.brand.name}
          aria-hidden={showWordmark ? true : undefined}
          className="block h-full w-full rounded-full object-cover"
        />
      </span>
      {showWordmark ? (
        <span
          className="font-semibold tracking-[-0.02em] text-ink"
          style={{ fontSize: 'clamp(16px, calc(18 * var(--u)), 22px)', lineHeight: 1 }}
        >
          {SITE.brand.name}
        </span>
      ) : null}
    </span>
  );
}
