import { useEffect, useMemo, useState } from 'react';
import { Chip } from '@/components/Chip';
import { ArrowRightIcon, ExternalLinkIcon, ShieldIcon } from '@/components/Icons';
import { Modal } from '@/components/Modal';
import { truncateAddress } from '@/lib/format';
import {
  detectWallets,
  listDiscoveredEip6963Providers,
  subscribeWalletDetection,
  waitForProviders,
} from '@/wallet/detect';
import { WALLET_INSTALL_URLS } from '@/wallet/errors';
import { evaluateOriginSafety } from '@/wallet/guards';
import { useWalletStore } from '@/wallet/store';
import type { WalletType } from '@/wallet/types';

export type WalletRowState = 'not-installed' | 'connected' | 'connecting' | 'error' | 'detected';

export interface DerivedWalletRow {
  state: WalletRowState;
  chipLabel: string;
  chipTone: 'neutral' | 'ok' | 'gold' | 'danger';
  errorReason: string | null;
}

/**
 * Pure row state priority resolver:
 * 1) not-installed -> 2) connected -> 3) connecting -> 4) error -> 5) detected
 */
export function deriveWalletRowState(params: {
  installed: boolean;
  isConnected: boolean;
  isConnecting: boolean;
  errorMessage?: string | null;
}): DerivedWalletRow {
  if (!params.installed) {
    return {
      state: 'not-installed',
      chipLabel: 'Not installed',
      chipTone: 'neutral',
      errorReason: null,
    };
  }
  if (params.isConnected) {
    return {
      state: 'connected',
      chipLabel: 'Connected',
      chipTone: 'ok',
      errorReason: null,
    };
  }
  if (params.isConnecting) {
    return {
      state: 'connecting',
      chipLabel: 'Check your wallet',
      chipTone: 'gold',
      errorReason: null,
    };
  }
  if (params.errorMessage) {
    return {
      state: 'error',
      chipLabel: 'Failed',
      chipTone: 'danger',
      errorReason: params.errorMessage,
    };
  }
  return {
    state: 'detected',
    chipLabel: 'Detected',
    chipTone: 'gold',
    errorReason: null,
  };
}

interface WalletDescriptor {
  type: WalletType;
  name: string;
  ecosystem: string;
  logoSrc: string;
  installUrl: string;
}

const WALLETS: readonly WalletDescriptor[] = [
  {
    type: 'metamask',
    name: 'MetaMask',
    ecosystem: 'Ethereum Mainnet',
    logoSrc: '/brand/wallets/metamask.svg',
    installUrl: WALLET_INSTALL_URLS.metamask,
  },
  {
    type: 'phantom',
    name: 'Phantom',
    ecosystem: 'Solana Mainnet',
    logoSrc: '/brand/wallets/phantom.svg',
    installUrl: WALLET_INSTALL_URLS.phantom,
  },
  {
    type: 'keplr',
    name: 'Keplr',
    ecosystem: 'Cosmos Hub',
    logoSrc: '/brand/wallets/keplr.svg',
    installUrl: WALLET_INSTALL_URLS.keplr,
  },
];

export function ConnectModal() {
  const {
    connectModalOpen,
    connectingWallet,
    session,
    walletErrors,
    closeConnectModal,
    connect,
    cancelConnect,
  } = useWalletStore();
  const [detected, setDetected] = useState(() => detectWallets());
  const [eip6963Providers, setEip6963Providers] = useState(() => listDiscoveredEip6963Providers());

  useEffect(() => {
    if (!connectModalOpen) return undefined;
    let active = true;
    const refresh = () => {
      if (!active) return;
      setDetected(detectWallets());
      setEip6963Providers(listDiscoveredEip6963Providers());
    };
    refresh();
    const unsubscribe = subscribeWalletDetection(refresh);
    void waitForProviders(400).then(refresh);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [connectModalOpen]);

  const originInfo = useMemo(() => evaluateOriginSafety(), []);

  const rows = useMemo(
    () =>
      WALLETS.map((w) => {
        const installed = detected[w.type];
        const isConnected = session?.walletType === w.type;
        const isConnecting = connectingWallet === w.type;
        const derived = deriveWalletRowState({
          installed,
          isConnected,
          isConnecting,
          errorMessage: walletErrors[w.type] ?? null,
        });
        return {
          ...w,
          ...derived,
        };
      }),
    [connectingWallet, detected, session, walletErrors],
  );

  const discoveredProvidersDebug = useMemo(() => {
    if (!import.meta.env.DEV) return '';
    if (eip6963Providers.length === 0) return 'Detected EIP-6963: none';
    return `Detected EIP-6963: ${eip6963Providers.map((entry) => `${entry.info.name} (${entry.info.rdns})`).join(', ')}`;
  }, [eip6963Providers]);

  const anyConnecting = connectingWallet !== null;

  return (
    <Modal
      open={connectModalOpen}
      title="Select Wallet"
      titleBadge={<Chip tone="gold">MAINNET</Chip>}
      onClose={closeConnectModal}
    >
      <div className="font-sans">
        {/* Domain verification status */}
        <div
          className={`mb-4 flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2 ${
            originInfo.mode === 'unrecognized'
              ? 'border-[rgba(231,166,74,0.4)] bg-[rgba(231,166,74,0.08)]'
              : 'border-line bg-surface-2'
          }`}
        >
          <div className="flex items-center gap-2">
            {originInfo.showShield ? <ShieldIcon size={14} className="shrink-0 text-gold" /> : null}
            <Chip
              tone={
                originInfo.mode === 'verified'
                  ? 'ok'
                  : originInfo.mode === 'unrecognized'
                    ? 'warn'
                    : 'neutral'
              }
            >
              {originInfo.chipLabel}
            </Chip>
          </div>
          <span
            className="type-mono truncate text-gold-hi"
            style={{ fontSize: 'clamp(11px, calc(12 * var(--u)), 13px)' }}
          >
            {originInfo.displayOrigin}
          </span>
        </div>

        {originInfo.mode === 'unrecognized' ? (
          <p
            role="alert"
            className="mb-4 rounded-[10px] border border-[rgba(231,166,74,0.35)] bg-[rgba(231,166,74,0.08)] px-3 py-2 text-xs text-status-warn"
          >
            Unrecognised domain detected. Wallet connections are disabled outside verified HTTPS
            Coren domains.
          </p>
        ) : null}

        {/* Wallet rows */}
        <div className="flex flex-col gap-[clamp(10px,calc(12*var(--u)),14px)]">
          {rows.map((row) => {
            const tile = (
              <span
                className="flex shrink-0 items-center justify-center border border-line bg-[#1a1816]"
                style={{
                  width: 'clamp(36px, calc(40 * var(--u)), 44px)',
                  height: 'clamp(36px, calc(40 * var(--u)), 44px)',
                  borderRadius: 'clamp(8px, calc(10 * var(--u)), 12px)',
                }}
              >
                <img
                  src={row.logoSrc}
                  alt=""
                  width={28}
                  height={28}
                  aria-hidden="true"
                  className="h-7 w-7 object-contain"
                />
              </span>
            );

            if (row.state === 'not-installed') {
              return (
                <a
                  key={row.type}
                  href={row.installUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focus-ring group flex w-full items-center justify-between gap-3 border border-line bg-surface-2 transition-[border-color,background-color,transform] duration-[220ms] ease-coren-out hover:border-[rgba(231,189,100,0.42)] hover:bg-[#201b16] active:scale-[0.995]"
                  style={{
                    minHeight: 'clamp(68px, calc(76 * var(--u)), 82px)',
                    padding: '0 clamp(14px, calc(20 * var(--u)), 22px)',
                    borderRadius: 'clamp(12px, calc(14 * var(--u)), 16px)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {tile}
                    <div className="min-w-0">
                      <p
                        className="truncate font-sans font-medium text-ink"
                        style={{ fontSize: 'clamp(15px, calc(16 * var(--u)), 17px)' }}
                      >
                        {row.name}
                      </p>
                      <p
                        className="truncate font-sans font-normal text-ink-muted"
                        style={{ fontSize: 'clamp(12px, calc(13 * var(--u)), 14px)' }}
                      >
                        {row.ecosystem}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Chip tone="neutral">Not installed</Chip>
                    <span className="inline-flex items-center gap-1 font-sans text-xs font-semibold uppercase tracking-[0.06em] text-gold transition-transform duration-[220ms] ease-coren-out group-hover:translate-x-[3px]">
                      Install <ExternalLinkIcon size={12} />
                    </span>
                  </div>
                </a>
              );
            }

            if (row.state === 'connecting') {
              return (
                <div
                  key={row.type}
                  className="relative flex w-full items-center justify-between gap-3 overflow-hidden border border-[rgba(231,189,100,0.42)] bg-[#201b16] text-left"
                  style={{
                    minHeight: 'clamp(68px, calc(76 * var(--u)), 82px)',
                    padding: '0 clamp(14px, calc(20 * var(--u)), 22px)',
                    borderRadius: 'clamp(12px, calc(14 * var(--u)), 16px)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {tile}
                    <div className="min-w-0 py-2">
                      <p
                        className="truncate font-sans font-medium text-ink"
                        style={{ fontSize: 'clamp(15px, calc(16 * var(--u)), 17px)' }}
                      >
                        {row.name}
                      </p>
                      <p
                        className="truncate font-sans font-normal text-ink-muted"
                        style={{ fontSize: 'clamp(12px, calc(13 * var(--u)), 14px)' }}
                      >
                        {row.ecosystem}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Chip tone="gold">Check your wallet</Chip>
                    <button
                      type="button"
                      onClick={cancelConnect}
                      className="focus-ring rounded px-1.5 py-0.5 font-sans text-xs font-medium text-ink-muted underline-offset-2 hover:text-ink hover:underline"
                    >
                      Cancel
                    </button>
                  </div>

                  <span
                    aria-hidden="true"
                    className="coren-btn-loading-bar absolute bottom-0 left-0 h-[2px] w-1/2 bg-gold"
                  />
                </div>
              );
            }

            const disabled = anyConnecting || !originInfo.canConnectHere;

            return (
              <button
                key={row.type}
                type="button"
                disabled={disabled}
                onClick={() => {
                  void connect(row.type, false);
                }}
                className="focus-ring group relative flex w-full items-center justify-between gap-3 overflow-hidden border border-line bg-surface-2 text-left transition-[border-color,background-color,transform,opacity] duration-[220ms] ease-coren-out hover:border-[rgba(231,189,100,0.42)] hover:bg-[#201b16] active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-60"
                style={{
                  minHeight: 'clamp(68px, calc(76 * var(--u)), 82px)',
                  padding: '0 clamp(14px, calc(20 * var(--u)), 22px)',
                  borderRadius: 'clamp(12px, calc(14 * var(--u)), 16px)',
                }}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {tile}
                  <div className="min-w-0 py-2">
                    <p
                      className="truncate font-sans font-medium text-ink"
                      style={{ fontSize: 'clamp(15px, calc(16 * var(--u)), 17px)' }}
                    >
                      {row.name}
                    </p>
                    <p
                      className="truncate font-sans font-normal text-ink-muted"
                      style={{ fontSize: 'clamp(12px, calc(13 * var(--u)), 14px)' }}
                    >
                      {row.ecosystem}
                    </p>
                    {row.state === 'error' && row.errorReason ? (
                      <p className="mt-1 truncate text-[12px] text-status-danger">
                        {row.errorReason}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {row.state === 'connected' && session ? (
                    <div className="flex flex-col items-end gap-1">
                      <Chip tone="ok" dot>
                        Connected
                      </Chip>
                      <span className="type-mono text-[11px] text-ink-muted">
                        {truncateAddress(session.address)}
                      </span>
                    </div>
                  ) : row.state === 'error' ? (
                    <>
                      <Chip tone="danger">Failed</Chip>
                      <span className="font-sans text-xs font-medium text-ink-muted group-hover:text-ink">
                        Try again
                      </span>
                    </>
                  ) : (
                    <>
                      <Chip tone="gold">Detected</Chip>
                      <ArrowRightIcon
                        size={15}
                        className="text-gold transition-transform duration-[220ms] ease-coren-out group-hover:translate-x-[3px]"
                      />
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer reassurance line */}
        <p className="mt-4 flex items-center gap-2 text-xs text-ink-muted">
          <ShieldIcon size={13} className="shrink-0 text-gold" />
          <span>Coren never asks for your seed phrase. Transactions settle on mainnet.</span>
        </p>
        {import.meta.env.DEV ? (
          <p
            data-testid="eip6963-debug"
            className="type-mono mt-2 truncate text-[11px] text-ink-faint"
          >
            {discoveredProvidersDebug}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
