export interface Eip1193RequestArgs {
  method: string;
  params?: unknown[] | Record<string, unknown>;
}

export interface Eip1193Provider {
  request: (args: Eip1193RequestArgs) => Promise<unknown>;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
  isMetaMask?: boolean;
  isPhantom?: boolean;
  isCoinbaseWallet?: boolean;
  isBraveWallet?: boolean;
  providers?: Eip1193Provider[];
}

export interface Eip6963ProviderInfo {
  uuid: string;
  name: string;
  icon: string;
  rdns: string;
}

export interface DiscoveredEip6963Provider {
  info: Eip6963ProviderInfo;
  provider: Eip1193Provider;
}

const discoveredByUuid = new Map<string, DiscoveredEip6963Provider>();
const announcementSubscribers = new Set<() => void>();
let discoveryInitialized = false;

function isFlaskAllowed(): boolean {
  return import.meta.env.DEV || import.meta.env.VITE_ALLOW_METAMASK_FLASK === 'true';
}

function isTargetMetaMaskRdns(rdns: string): boolean {
  const normalized = rdns.trim().toLowerCase();
  if (normalized === 'io.metamask') return true;
  if (isFlaskAllowed() && normalized === 'io.metamask.flask') return true;
  return false;
}

function isCleanMetaMaskFallbackCandidate(candidate: unknown): candidate is Eip1193Provider {
  if (typeof candidate !== 'object' || candidate === null) return false;
  const p = candidate as Partial<Eip1193Provider>;
  if (typeof p.request !== 'function') return false;
  return (
    p.isMetaMask === true &&
    p.isPhantom !== true &&
    p.isCoinbaseWallet !== true &&
    p.isBraveWallet !== true
  );
}

function handleAnnounceProvider(event: Event): void {
  const detail = (event as CustomEvent<Partial<DiscoveredEip6963Provider> | undefined>).detail;
  const info = detail?.info;
  const provider = detail?.provider;
  if (!info || !info.uuid || typeof info.rdns !== 'string') return;
  if (!provider || typeof provider.request !== 'function') return;

  discoveredByUuid.set(info.uuid, {
    info: {
      uuid: info.uuid,
      name: info.name || 'Unknown Provider',
      icon: info.icon || '',
      rdns: info.rdns,
    },
    provider,
  });

  for (const listener of announcementSubscribers) {
    listener();
  }
}

export function initEvmDiscovery(): void {
  if (typeof window === 'undefined') return;
  if (!discoveryInitialized) {
    window.addEventListener('eip6963:announceProvider', handleAnnounceProvider);
    discoveryInitialized = true;
    window.dispatchEvent(new Event('eip6963:requestProvider'));
  }
}

initEvmDiscovery();

export function listDiscoveredEip6963Providers(): DiscoveredEip6963Provider[] {
  return Array.from(discoveredByUuid.values());
}

export function getMetaMaskProvider(): Eip1193Provider | null {
  if (typeof window === 'undefined') return null;
  initEvmDiscovery();

  // Primary path: strict EIP-6963 rdns match
  if (discoveredByUuid.size > 0) {
    for (const entry of discoveredByUuid.values()) {
      if (isTargetMetaMaskRdns(entry.info.rdns)) {
        return entry.provider;
      }
    }
    return null;
  }

  // Legacy fallback ONLY when EIP-6963 yielded zero announcements
  const win = window as unknown as { ethereum?: Eip1193Provider };
  const legacyEth = win.ethereum;
  if (!legacyEth) return null;

  if (Array.isArray(legacyEth.providers) && legacyEth.providers.length > 0) {
    for (const candidate of legacyEth.providers) {
      if (isCleanMetaMaskFallbackCandidate(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  return isCleanMetaMaskFallbackCandidate(legacyEth) ? legacyEth : null;
}

export function waitForProviders(timeoutMs = 400): Promise<Eip1193Provider | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  initEvmDiscovery();

  const existingEip6963Match = Array.from(discoveredByUuid.values()).find((entry) =>
    isTargetMetaMaskRdns(entry.info.rdns),
  );
  if (existingEip6963Match) {
    return Promise.resolve(existingEip6963Match.provider);
  }

  return new Promise((resolve) => {
    const state = {
      settled: false,
      timerId: undefined as number | undefined,
      unsub: undefined as (() => void) | undefined,
    };

    const finish = () => {
      if (state.settled) return;
      state.settled = true;
      if (state.timerId !== undefined) {
        window.clearTimeout(state.timerId);
      }
      state.unsub?.();
      resolve(getMetaMaskProvider());
    };

    state.unsub = subscribeEip6963Announcements(() => {
      const matched = Array.from(discoveredByUuid.values()).some((entry) =>
        isTargetMetaMaskRdns(entry.info.rdns),
      );
      if (matched) {
        finish();
      }
    });

    window.dispatchEvent(new Event('eip6963:requestProvider'));
    if (!state.settled) {
      state.timerId = window.setTimeout(finish, Math.max(0, timeoutMs));
    }
  });
}

export function subscribeEip6963Announcements(listener: () => void): () => void {
  initEvmDiscovery();
  announcementSubscribers.add(listener);
  return () => {
    announcementSubscribers.delete(listener);
  };
}

export function resetEvmDiscoveryForTest(): void {
  discoveredByUuid.clear();
  if (typeof window !== 'undefined' && discoveryInitialized) {
    window.removeEventListener('eip6963:announceProvider', handleAnnounceProvider);
    discoveryInitialized = false;
  }
}
