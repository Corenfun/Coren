import '@/styles/tokens.css';
import '@/styles/typography.css';
import '@/styles/base.css';
import '@/styles/utilities.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/App';
import { initFilmGrain } from '@/lib/grain';

initFilmGrain();

if (import.meta.env.DEV && typeof document !== 'undefined' && 'fonts' in document) {
  void document.fonts.ready.then(() => {
    const faces = Array.from(document.fonts);
    const hasGeist = faces.some((f) => f.family.includes('Geist') && f.status === 'loaded');
    const hasGeistMono = faces.some(
      (f) => f.family.includes('Geist Mono') && f.status === 'loaded',
    );
    if (hasGeist && hasGeistMono) {
      // eslint-disable-next-line no-console
      console.info('[Coren] Self-hosted fonts loaded cleanly (Geist & Geist Mono).');
    } else {
      // eslint-disable-next-line no-console
      console.warn(
        `[Coren] Font verification incomplete — Geist loaded: ${String(hasGeist)}, Geist Mono loaded: ${String(hasGeistMono)}`,
      );
    }
  });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root mount element #root was not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
