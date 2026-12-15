import { GitHubIcon, XLogoIcon } from '@/components/Icons/brands';
import { SITE } from '@/config/site';

const SOCIAL_ICONS = { github: GitHubIcon, x: XLogoIcon } as const;

export function SocialLinks({ className = '' }: { className?: string }) {
  return (
    <div className={`items-center gap-1 ${className}`}>
      {SITE.socials.map((item) => {
        const Icon = SOCIAL_ICONS[item.id];
        return (
          <a
            key={item.id}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.label}
            title={item.label}
            className="focus-ring inline-flex h-9 w-9 items-center justify-center rounded-pill text-ink-muted transition-colors duration-micro hover:text-gold"
          >
            <Icon size={16} />
          </a>
        );
      })}
    </div>
  );
}
