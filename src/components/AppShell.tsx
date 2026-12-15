import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Footer } from '@/components/Footer';
import { Nav } from '@/components/Nav';
import { truncateAddress } from '@/lib/format';
import { useWalletStore } from '@/wallet/store';

export interface AppShellProps {
  children: ReactNode;
}

/**
 * Shared shell for marketplace, legal, status, and docs routes:
 * Nav + 220ms route transition over the persistent ambient WebGL2 canvas + Footer.
 */
export function AppShell({ children }: AppShellProps) {
  const location = useLocation();
  const { session, openConnectModal } = useWalletStore();

  return (
    <div className="relative z-10 flex min-h-screen flex-col pb-12 text-ink">
      <Nav
        onOpenConnect={openConnectModal}
        connectedLabel={session ? truncateAddress(session.address) : null}
      />
      <main
        key={location.pathname}
        className="coren-route-transition relative z-10 flex-1 px-[22px] pb-20 pt-28 min-[821px]:[@media(min-aspect-ratio:1/1)]:px-[calc(71*var(--u))]"
      >
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
      <Footer />
    </div>
  );
}
