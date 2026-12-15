import type { Keplr } from '@keplr-wallet/types';
import {
  getMetaMaskProvider,
  listDiscoveredEip6963Providers,
  subscribeEip6963Announcements,
  waitForProviders,
  type DiscoveredEip6963Provider,
  type Eip1193Provider,
} from '@/wallet/evm-discovery';

export interface PhantomSolanaProvider {
  isPhantom: true;
  isConnected?: boolean;
  publicKey?: { toBase58: () => string; toString: () => string } | null;
  cluster?: string;
  network?: string;
  connect: (opts?: {
    onlyIfTrusted?: boolean;
  }) => Promise<{ publicKey: { toBase58: () => string } }>;
  disconnect: () => Promise<void>;
  signAndSendTransaction?: (tx: unknown, options?: unknown) => Promise<{ signature: string }>;
  signTransaction?: (tx: unknown) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  off?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
}

export type KeplrProvider = Keplr & {
  getOfflineSignerAuto?: (chainId: string) => Promise<ReturnType<Keplr['getOfflineSigner']>>;
};

export interface WalletDetectionResult {
  metamask: boolean;
  phantom: boolean;
  keplr: boolean;
}

export function getPhantomSolanaProvider(): PhantomSolanaProvider | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    phantom?: { solana?: Partial<PhantomSolanaProvider> };
  };
  const candidate = win.phantom?.solana;
  if (candidate?.isPhantom === true) {
    return candidate as PhantomSolanaProvider;
  }
  return null;
}

export function getKeplrProvider(): KeplrProvider | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { keplr?: Partial<KeplrProvider> };
  const candidate = win.keplr;
  if (candidate && typeof candidate.enable === 'function') {
    return candidate as KeplrProvider;
  }
  return null;
}

export function detectWallets(): WalletDetectionResult {
  return {
    metamask: getMetaMaskProvider() !== null,
    phantom: getPhantomSolanaProvider() !== null,
    keplr: getKeplrProvider() !== null,
  };
}

export function resolveMetaMaskProvider(): Eip1193Provider | null {
  return getMetaMaskProvider();
}

export function subscribeWalletDetection(listener: () => void): () => void {
  return subscribeEip6963Announcements(listener);
}

export { listDiscoveredEip6963Providers, waitForProviders };
export type { DiscoveredEip6963Provider, Eip1193Provider };
