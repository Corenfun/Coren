import { useEffect } from 'react';
import { SITE } from '@/config/site';

export function useDocumentTitle(pageTitle?: string): void {
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} — ${SITE.brand.name}` : SITE.brand.name;
  }, [pageTitle]);
}
