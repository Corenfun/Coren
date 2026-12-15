import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Eyebrow } from '@/components/Eyebrow';
import { LineReveal } from '@/components/LineReveal';
import { SITE } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function NotFound() {
  useDocumentTitle(SITE.pages.notFound.title);

  return (
    <AppShell>
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center text-center">
        <div className="surface-card w-full space-y-5 rounded-lg p-8">
          <div className="flex items-center justify-center gap-2">
            <Eyebrow>Navigation</Eyebrow>
            <Chip tone="gold">404</Chip>
          </div>
          <LineReveal
            as="h1"
            lines={['Route Not Found']}
            goldWords={['Found']}
            className="type-h2-b"
          />
          <p className="mx-auto max-w-sm text-sm text-ink-muted">
            {SITE.pages.notFound.description}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/" className="focus-ring rounded-pill">
              <Button variant="primary">{SITE.pages.notFound.cta}</Button>
            </Link>
            <Link to="/market" className="focus-ring rounded-pill">
              <Button variant="secondary">Explore Market</Button>
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
