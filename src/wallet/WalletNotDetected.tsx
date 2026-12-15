import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { WalletIcon } from '@/components/Icons';

export interface WalletNotDetectedProps {
  onConnectClick: () => void;
  title?: string;
  description?: string;
}

export function WalletNotDetected({
  onConnectClick,
  title = 'Wallet not detected',
  description = 'Connect an Ethereum Mainnet, Solana, or Cosmos Hub wallet to inspect live balances, sign orders, or manage active rentals.',
}: WalletNotDetectedProps) {
  return (
    <div className="surface-card flex flex-col items-start justify-between gap-6 rounded-lg p-8 md:flex-row md:items-center">
      <div className="space-y-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line-strong bg-surface-2 text-gold">
            <WalletIcon size={18} />
          </span>
          <Chip tone="warn">No active signer</Chip>
        </div>
        <h2 className="text-lg font-medium tracking-tight text-ink">{title}</h2>
        <p className="max-w-xl text-xs leading-relaxed text-ink-muted">{description}</p>
      </div>
      <Button variant="primary" onClick={onConnectClick}>
        Select Wallet
      </Button>
    </div>
  );
}
