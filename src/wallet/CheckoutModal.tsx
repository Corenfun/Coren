import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ExternalLinkIcon, XIcon } from '@/components/Icons';
import { Logo } from '@/components/Logo';
import { Tooltip } from '@/components/Tooltip';
import { CHAINS, getExplorerTxUrl } from '@/config/chains';
import { FEE_POLICY_COPY, getFeeRecipient } from '@/config/fees';
import { truncateAddress } from '@/lib/format';
import { formatSmallestUnits } from '@/wallet/fees';
import { canTransact, checkRpcHealth, isEvmMainnetChainAllowed } from '@/wallet/guards';
import { useWalletStore } from '@/wallet/store';

const STEP_LABELS = ['Review', 'Sign', 'Pending', 'Result'] as const;

export function CheckoutModal() {
  const {
    session,
    checkout,
    closeCheckout,
    openConnectModal,
    switchNetworkToMainnet,
    executeActiveCheckout,
    simulateActiveCheckout,
  } = useWalletStore();
  const [elapsedSec, setElapsedSec] = useState(0);
  const [rpcHealthy, setRpcHealthy] = useState<boolean | null>(null);

  const isPending = checkout?.step === 'pending';

  useEffect(() => {
    if (!checkout) return;
    let active = true;
    void checkRpcHealth(checkout.intent.chain).then((healthy) => {
      if (active) setRpcHealthy(healthy);
    });
    return () => {
      active = false;
    };
  }, [checkout]);

  useEffect(() => {
    if (!checkout) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        closeCheckout();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [checkout, isPending, closeCheckout]);

  useEffect(() => {
    if (!isPending || !checkout.startedAtMs) return;
    const startMs = checkout.startedAtMs;
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startMs) / 1000));
    }, 1000);
    return () => {
      window.clearInterval(id);
    };
  }, [isPending, checkout?.startedAtMs]);

  if (!checkout) return null;

  const {
    intent,
    step,
    txHash,
    confirmations,
    finalityLabel,
    estimate,
    estimating,
    estimateError,
    errorMessage,
  } = checkout;
  const activeStepIndex = step === 'review' ? 0 : step === 'sign' ? 1 : step === 'pending' ? 2 : 3;

  const chainCfg = CHAINS[intent.chain];
  const feeRecipient = estimate?.feeRecipient ?? getFeeRecipient(chainCfg.family);
  const feeAction =
    intent.action === 'extend' || intent.action === 'end-rental' || intent.action === 'payout'
      ? 'rent'
      : intent.action;

  const transactCheck = canTransact(intent.chain, {
    connected: Boolean(session),
    connectedFamily: session?.family,
    connectedChainKey: session?.chainKey,
    wrongNetwork: session?.wrongNetwork,
    networkName: session?.networkName,
    amountNative: intent.amountNative,
    rpcHealthyOverride: rpcHealthy,
  });

  const checkoutInfraBlocked =
    !transactCheck.ok &&
    (transactCheck.code === 'NO_CONTRACT' ||
      transactCheck.code === 'NO_RPC' ||
      transactCheck.code === 'BAD_FEE_ADDRESS' ||
      transactCheck.code === 'OVER_CAP' ||
      Boolean(session));

  const handleDownloadReceipt = () => {
    const lines = [
      'Coren Mainnet Settlement Receipt',
      `Action: ${intent.title}`,
      `Details: ${intent.subtitle}`,
      `Network: ${chainCfg.name} (MAINNET)`,
      `Amount: ${String(intent.amountNative)} ${intent.nativeSymbol}`,
      `Platform Fee: ${String(intent.fee.platformFeeNative)} ${intent.nativeSymbol} (${String(intent.fee.platformFeeBps / 100)}%)`,
      `Fee Recipient: ${feeRecipient}`,
      `Network Fee Estimate: ${estimate?.networkFeeFormatted ?? `${String(intent.fee.networkFeeEstimateNative)} ${intent.nativeSymbol}`}`,
      `Total: ${String(intent.fee.totalNative)} ${intent.nativeSymbol}`,
      `Tx Hash: ${txHash ?? 'N/A'}`,
      `Idempotency Key: ${checkout.idempotencyKey}`,
      `Timestamp: ${new Date().toISOString()}`,
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coren-receipt-${String(Date.now())}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mainnet Checkout"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(8,5,2,0.72)] p-4 backdrop-blur-[12px]"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close checkout backdrop"
        disabled={isPending}
        onClick={() => {
          if (!isPending) closeCheckout();
        }}
        className="fixed inset-0 cursor-default bg-transparent"
      />
      <div className="surface-card relative z-10 w-full max-w-lg rounded-lg p-6 text-ink">
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-medium tracking-tight">{intent.title}</h2>
            <Chip tone="gold">MAINNET</Chip>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={closeCheckout}
            aria-label="Close checkout"
            className="focus-ring rounded-full p-1 text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
          >
            <XIcon size={16} />
          </button>
        </div>

        <ol className="my-4 grid grid-cols-4 gap-2" aria-label="Checkout progress">
          {STEP_LABELS.map((label, idx) => {
            const active = idx <= activeStepIndex;
            return (
              <li key={label} className="space-y-1">
                <div
                  className={`h-[2px] w-full rounded-full ${active ? 'bg-gold' : 'bg-surface-3'}`}
                />
                <span
                  className={`block font-mono text-[10px] uppercase tracking-wider ${
                    active ? 'text-gold-hi' : 'text-ink-faint'
                  }`}
                >
                  {idx + 1}. {label}
                </span>
              </li>
            );
          })}
        </ol>

        {step === 'review' ? (
          <div className="space-y-4">
            <div className="rounded-md border border-line bg-surface-2 p-4 text-xs">
              <p className="font-medium text-ink">{intent.subtitle}</p>
              <p className="mt-1 text-ink-muted">Network: {chainCfg.name}</p>
              <p className="mt-1 text-[11px] text-ink-faint">{FEE_POLICY_COPY[feeAction]}</p>
            </div>

            <div className="space-y-2 rounded-md border border-line bg-surface-2 p-4 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>Subtotal</span>
                <span className="type-mono text-ink">
                  {intent.amountNative} {intent.nativeSymbol}
                </span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>
                  Platform fee (
                  {((estimate?.platformFeeBps ?? intent.fee.platformFeeBps) / 100).toFixed(2)}%)
                </span>
                <span className="type-mono text-ink">
                  {estimate
                    ? `${formatSmallestUnits(estimate.platformFeeSmallest, chainCfg.decimals, 8)} ${intent.nativeSymbol}`
                    : `${String(intent.fee.platformFeeNative)} ${intent.nativeSymbol}`}
                </span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Fee recipient</span>
                <span className="type-mono text-ink" title={feeRecipient}>
                  {truncateAddress(feeRecipient)}
                </span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Estimated network fee</span>
                <span className="type-mono text-ink">
                  {estimating
                    ? 'Simulating...'
                    : (estimate?.networkFeeFormatted ??
                      `${String(intent.fee.networkFeeEstimateNative)} ${intent.nativeSymbol}`)}
                </span>
              </div>
              <div className="flex justify-between border-t border-line pt-2 font-medium text-ink">
                <span>Total</span>
                <span className="type-mono text-gold-hi">
                  {estimate
                    ? `${formatSmallestUnits(estimate.totalBuyerSmallest + estimate.networkFeeSmallest, chainCfg.decimals, 8)} ${intent.nativeSymbol}`
                    : `${String(intent.fee.totalNative)} ${intent.nativeSymbol}`}
                </span>
              </div>
            </div>

            {estimate?.parsedInstructions && estimate.parsedInstructions.length > 0 ? (
              <div className="rounded-md border border-line bg-surface-2 p-3 text-[11px]">
                <p className="mb-1 font-medium uppercase tracking-wider text-ink-muted">
                  Simulated Instructions
                </p>
                <ul className="type-mono space-y-1 text-ink-faint">
                  {estimate.parsedInstructions.map((line) => (
                    <li key={line} className="truncate" title={line}>
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {checkoutInfraBlocked && transactCheck.reason ? (
              <div
                role="alert"
                className="rounded-md border border-[rgba(231,166,74,0.38)] bg-[rgba(231,166,74,0.08)] p-3 text-xs text-status-warn"
              >
                <p>{transactCheck.reason}</p>
                {import.meta.env.DEV && transactCheck.code === 'NO_CONTRACT' ? (
                  <p className="type-mono mt-1 text-[11px] text-ink-muted">
                    Dev note: deploy contracts/src/CorenMarket.sol and set{' '}
                    {`VITE_MARKETPLACE_CONTRACT_${String(chainCfg.id)}`} in .env to enable signing.
                  </p>
                ) : null}
              </div>
            ) : estimateError ? (
              <div
                role="alert"
                className="rounded-md border border-status-danger/40 bg-[rgba(224,104,90,0.08)] p-3 text-xs text-status-danger"
              >
                {estimateError}
              </div>
            ) : null}

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="ghost" onClick={closeCheckout}>
                Cancel
              </Button>
              {checkoutInfraBlocked && transactCheck.reason ? (
                session?.walletType === 'metamask' &&
                chainCfg.family === 'evm' &&
                transactCheck.code === 'WRONG_NETWORK' &&
                typeof chainCfg.id === 'number' &&
                isEvmMainnetChainAllowed(chainCfg.id) ? (
                  <Button
                    variant="primary"
                    onClick={() => {
                      void switchNetworkToMainnet(intent.chain);
                    }}
                  >
                    Switch to {chainCfg.name}
                  </Button>
                ) : (
                  <Tooltip label={transactCheck.reason}>
                    <Button variant="primary" disabled>
                      Confirm & Sign
                    </Button>
                  </Tooltip>
                )
              ) : !session ? (
                <Button variant="primary" onClick={openConnectModal}>
                  Select Wallet
                </Button>
              ) : estimateError ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    void simulateActiveCheckout();
                  }}
                >
                  Re-simulate
                </Button>
              ) : (
                <Button
                  variant="primary"
                  disabled={estimating}
                  onClick={() => {
                    void executeActiveCheckout();
                  }}
                >
                  Confirm & Sign
                </Button>
              )}
            </div>
          </div>
        ) : null}

        {step === 'sign' ? (
          <div className="flex flex-col items-center py-8 text-center">
            <div className="relative flex h-20 w-20 animate-pulse items-center justify-center rounded-full border border-gold/50">
              <Logo size="hero" showWordmark={false} />
            </div>
            <p className="mt-5 text-sm font-medium text-ink">Confirm in your wallet</p>
            <p className="mt-1.5 text-xs text-ink-muted">
              Review the {chainCfg.name} signature prompt in{' '}
              {session?.providerName ?? 'your wallet'}.
            </p>
          </div>
        ) : null}

        {step === 'pending' ? (
          <div className="space-y-4 py-4 text-xs">
            <div className="space-y-2 rounded-md border border-line bg-surface-2 p-4">
              <div className="flex justify-between">
                <span className="text-ink-muted">Status</span>
                <Chip tone="warn" dot>
                  {finalityLabel ?? 'Confirming'}
                </Chip>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Confirmations</span>
                <span className="type-mono text-ink">{confirmations}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Elapsed</span>
                <span className="type-mono text-ink">{elapsedSec}s</span>
              </div>
              {txHash ? (
                <div className="flex items-center justify-between border-t border-line pt-2">
                  <span className="type-mono text-ink-muted">{truncateAddress(txHash, 10, 6)}</span>
                  <a
                    href={getExplorerTxUrl(intent.chain, txHash)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-gold hover:underline"
                  >
                    Explorer <ExternalLinkIcon size={13} />
                  </a>
                </div>
              ) : null}
            </div>
            <p className="text-[11px] text-ink-faint">
              Dismissal is locked while this mainnet transaction is pending finality.
            </p>
          </div>
        ) : null}

        {step === 'confirmed' ? (
          <div className="flex flex-col items-center py-6 text-center">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <circle cx="24" cy="24" r="21" stroke="var(--ok)" strokeWidth="1.5" />
              <path
                d="M15 24.5L21 30.5L33 18.5"
                stroke="var(--ok)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p className="mt-4 text-sm font-medium text-ink">Confirmed</p>
            <p className="mt-1 text-xs text-ink-muted">
              {finalityLabel ?? `${String(confirmations)} confirmation(s)`}
            </p>
            {txHash ? (
              <a
                href={getExplorerTxUrl(intent.chain, txHash)}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs text-gold hover:underline"
              >
                View on {chainCfg.explorerName} <ExternalLinkIcon size={12} />
              </a>
            ) : null}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button variant="secondary" onClick={handleDownloadReceipt}>
                Download receipt
              </Button>
              <Button variant="primary" onClick={closeCheckout}>
                Done
              </Button>
            </div>
          </div>
        ) : null}

        {step === 'failed' ? (
          <div className="space-y-4 py-4">
            <div className="rounded-md border border-status-danger/40 bg-[rgba(224,104,90,0.08)] p-4">
              <p className="text-xs font-medium text-status-danger">
                Transaction could not proceed
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{errorMessage}</p>
            </div>
            <div className="flex items-center justify-between pt-2">
              <a
                href="#legal-disclosures"
                onClick={closeCheckout}
                className="text-xs text-ink-muted underline hover:text-ink"
              >
                Contact
              </a>
              <div className="flex gap-3">
                <Button variant="ghost" onClick={closeCheckout}>
                  Close
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    void executeActiveCheckout();
                  }}
                >
                  Retry
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
