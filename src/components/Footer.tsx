import { Link } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { SocialLinks } from '@/components/SocialLinks';
import { SITE } from '@/config/site';

export interface FooterProps {
  embedded?: boolean;
}

export function Footer({ embedded = false }: FooterProps) {
  return (
    <footer
      className={
        embedded
          ? 'mt-4 rounded-[12px] border border-line bg-[rgba(21,18,16,0.9)] px-5 py-5'
          : 'relative z-10 border-t border-line bg-[rgba(14,9,4,0.88)]'
      }
    >
      <div
        className={
          embedded
            ? 'flex flex-col justify-between gap-5 md:flex-row md:items-center'
            : 'mx-auto flex max-w-6xl flex-col justify-between gap-8 px-6 py-12 md:flex-row md:items-center'
        }
      >
        <div className="space-y-2">
          <Logo size={embedded ? 'nav' : 'footer'} />
          <p className="text-xs text-ink-muted">
            {SITE.brand.tagline} · {SITE.brand.settlementNote}
          </p>
          <p className="text-[11px] text-ink-faint">{SITE.brand.riskDisclaimer}</p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-ink-muted">
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4">
            {SITE.nav.map((item) => (
              <Link
                key={item.id}
                to={item.to}
                className="focus-ring rounded-sm transition-colors duration-micro hover:text-ink"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <nav
            aria-label="Legal and operational links"
            className="flex flex-wrap items-center gap-4"
          >
            {SITE.legal.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                className="focus-ring rounded-sm transition-colors duration-micro hover:text-ink"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <SocialLinks className="flex" />
        </div>
      </div>
    </footer>
  );
}
