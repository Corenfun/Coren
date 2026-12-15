import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/Button';
import { Eyebrow } from '@/components/Eyebrow';
import { ExternalLinkIcon } from '@/components/Icons';
import { LineReveal } from '@/components/LineReveal';
import { SITE } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { WALLET_INSTALL_URLS } from '@/wallet/errors';
import { useWalletStore } from '@/wallet/store';
import { WalletNotDetected } from '@/wallet/WalletNotDetected';

const INSTALLERS = [
  {
    name: 'MetaMask',
    network: 'Ethereum Mainnet',
    url: WALLET_INSTALL_URLS.metamask,
  },
  {
    name: 'Phantom',
    network: 'Solana Mainnet-Beta',
    url: WALLET_INSTALL_URLS.phantom,
  },
  {
    name: 'Keplr',
    network: 'Cosmos Hub (cosmoshub-4)',
    url: WALLET_INSTALL_URLS.keplr,
  },
] as const;

export function WalletNotDetectedPage() {
  useDocumentTitle(SITE.pages.walletNotDetected.title);
  const { openConnectModal } = useWalletStore();

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-8">
        <header className="space-y-3 border-b border-line pb-6">
          <Eyebrow>Signer Extension</Eyebrow>
          <LineReveal
            as="h1"
            lines={['Wallet Not Detected']}
            goldWords={['Detected']}
            className="type-h2-b"
          />
          <p className="type-body">{SITE.pages.walletNotDetected.description}</p>
        </header>

        <WalletNotDetected onConnectClick={openConnectModal} />

        <div className="grid gap-4 sm:grid-cols-3">
          {INSTALLERS.map((w) => (
            <a
              key={w.name}
              href={w.url}
              target="_blank"
              rel="noreferrer"
              className="surface-card card-lift focus-ring flex flex-col justify-between gap-4 rounded-lg p-4"
            >
              <div>
                <p className="text-sm font-medium text-ink">{w.name}</p>
                <p className="mt-1 text-xs text-ink-muted">{w.network}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-gold">
                Official Install <ExternalLinkIcon size={12} />
              </span>
            </a>
          ))}
        </div>

        <Link to="/market" className="focus-ring inline-block rounded-pill">
          <Button variant="secondary">Return to Market</Button>
        </Link>
      </div>
    </AppShell>
  );
}
