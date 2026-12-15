import { CHAINS, type ChainKey } from '@/config/chains';
import { FEE_BPS, FEE_POLICY_COPY, getFeeRecipient, type SettlementAction } from '@/config/fees';
import { InfoIcon } from '@/components/Icons';
import { Popover } from '@/components/Popover';
import { truncateAddress } from '@/lib/format';

export interface FeePopoverProps {
  action: SettlementAction;
  chain: ChainKey;
}

export function FeePopover({ action, chain }: FeePopoverProps) {
  const chainCfg = CHAINS[chain];
  const bps = FEE_BPS[action];
  const recipient = getFeeRecipient(chainCfg.family);

  return (
    <Popover
      align="right"
      trigger={
        <span
          aria-label={`${action} fee details`}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface-2 text-ink-muted transition-colors hover:border-gold hover:text-gold"
        >
          <InfoIcon size={14} />
        </span>
      }
    >
      <div className="w-60 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-medium text-ink">Protocol Fee</span>
          <span className="type-mono text-gold">{(bps / 100).toFixed(2)}%</span>
        </div>
        <p className="leading-relaxed text-ink-muted">{FEE_POLICY_COPY[action]}</p>
        <div className="space-y-1 border-t border-line pt-2 text-[11px]">
          <div className="flex justify-between">
            <span className="text-ink-faint">Recipient</span>
            <span className="type-mono text-ink" title={recipient}>
              {truncateAddress(recipient)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-faint">Network</span>
            <span className="text-ink">{chainCfg.name}</span>
          </div>
        </div>
      </div>
    </Popover>
  );
}
