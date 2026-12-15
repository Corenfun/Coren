import { CHAINS, type ChainFamily, type ChainKey } from '@/config/chains';
import {
  DEMO_REASON,
  env,
  getEvmRpcForChain,
  getMarketplaceContractForChain,
  type CorenEnv,
} from '@/config/env';
import { FEE_RECIPIENT_STATUS, type FeeRecipientValidation } from '@/config/fees';
import { detectWallets } from '@/wallet/detect';
import { CapExceededError, ChainUnavailableError, MainnetGuardError } from '@/wallet/errors';
import type { WalletType } from '@/wallet/types';

const ALLOWED_EVM_MAINNET_CHAIN_IDS = new Set<number>([1, 8453, 137, 4663]);
const RPC_HEALTH_TTL_MS = 60_000;

interface RpcHealthEntry {
  ok: boolean;
  checkedAtMs: number;
}

const rpcHealthCache = new Map<ChainKey, RpcHealthEntry>();

export type TransactBlockCode =
  'NO_RPC' | 'NO_CONTRACT' | 'WRONG_NETWORK' | 'BAD_FEE_ADDRESS' | 'OVER_CAP';

export type CanTransactResult =
  { ok: true; code: null; reason: null } | { ok: false; code: TransactBlockCode; reason: string };

export interface CanTransactOptions {
  connected?: boolean;
  connectedFamily?: ChainFamily | null;
  connectedChainKey?: ChainKey | null;
  wrongNetwork?: boolean;
  networkName?: string;
  amountNative?: number;
  envOverride?: CorenEnv;
  feeStatusOverride?: Record<ChainFamily, FeeRecipientValidation>;
  rpcHealthyOverride?: boolean | null;
}

export type OriginSafetyMode = 'dev' | 'verified' | 'unrecognized';

export interface OriginSafetyResult {
  mode: OriginSafetyMode;
  chipLabel: string;
  displayOrigin: string;
  showShield: boolean;
  canConnectHere: boolean;
}

function normalizeTargetToFamily(target: ChainKey | ChainFamily | WalletType): ChainFamily {
  if (
    target === 'evm' ||
    target === 'ethereum' ||
    target === 'base' ||
    target === 'polygon' ||
    target === 'robinhood' ||
    target === 'metamask'
  ) {
    return 'evm';
  }
  if (target === 'solana' || target === 'phantom') {
    return 'solana';
  }
  return 'cosmos';
}

/**
 * Checks strictly whether the browser wallet extension is available.
 * Never depends on RPC URLs, env vars, or deployed contract addresses.
 */
export function canConnect(target: ChainKey | ChainFamily | WalletType): boolean {
  if (typeof window === 'undefined') return false;
  const family = normalizeTargetToFamily(target);
  const detected = detectWallets();
  if (family === 'evm') {
    return detected.metamask;
  }
  if (family === 'solana') {
    return detected.phantom;
  }
  return detected.keplr;
}

export function clearRpcHealthCache(): void {
  rpcHealthCache.clear();
}

export function getCachedRpcHealth(chain: ChainKey): boolean | null {
  const entry = rpcHealthCache.get(chain);
  if (!entry) return null;
  if (Date.now() - entry.checkedAtMs > RPC_HEALTH_TTL_MS) {
    rpcHealthCache.delete(chain);
    return null;
  }
  return entry.ok;
}

function resolveRpcUrlForChain(chain: ChainKey, cfg: CorenEnv): string | undefined {
  switch (chain) {
    case 'ethereum':
    case 'base':
    case 'polygon':
    case 'robinhood':
      return getEvmRpcForChain(chain, cfg);
    case 'solana':
      return cfg.solanaRpc;
    case 'cosmos':
      return cfg.cosmosRpc;
  }
}

/**
 * Pings the chain RPC endpoint (eth_blockNumber / getHealth / /status) and caches for 60s.
 */
export async function checkRpcHealth(
  chain: ChainKey,
  force = false,
  cfg: CorenEnv = env,
): Promise<boolean> {
  if (!force) {
    const cached = getCachedRpcHealth(chain);
    if (cached !== null) return cached;
  }

  const url = resolveRpcUrlForChain(chain, cfg);
  if (!url) {
    rpcHealthCache.set(chain, { ok: false, checkedAtMs: Date.now() });
    return false;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, 4_000);

  let healthy = false;
  try {
    if (chain === 'cosmos') {
      const res = await fetch(`${url.replace(/\/$/, '')}/status`, {
        method: 'GET',
        signal: controller.signal,
      });
      healthy = res.ok;
    } else if (chain === 'solana') {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getHealth' }),
        signal: controller.signal,
      });
      if (res.ok) {
        const payload = (await res.json()) as { result?: string; error?: unknown };
        healthy = payload.result === 'ok' && !payload.error;
      }
    } else {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }),
        signal: controller.signal,
      });
      if (res.ok) {
        const payload = (await res.json()) as { result?: unknown; error?: unknown };
        healthy = typeof payload.result === 'string' && !payload.error;
      }
    }
  } catch {
    healthy = false;
  } finally {
    clearTimeout(timeout);
  }

  rpcHealthCache.set(chain, { ok: healthy, checkedAtMs: Date.now() });
  return healthy;
}

/**
 * Evaluates full settlement readiness independently from wallet connection ability.
 */
export function canTransact(chain: ChainKey, options: CanTransactOptions = {}): CanTransactResult {
  const cfg = options.envOverride ?? env;
  const fees = options.feeStatusOverride ?? FEE_RECIPIENT_STATUS;
  const chainMeta = CHAINS[chain];

  const feeStatus = fees[chainMeta.family];
  if (!feeStatus.valid) {
    return {
      ok: false,
      code: 'BAD_FEE_ADDRESS',
      reason: feeStatus.reason ?? `${chainMeta.name} fee recipient failed validation.`,
    };
  }

  if (chainMeta.isL2 && !cfg.enableL2) {
    return {
      ok: false,
      code: 'WRONG_NETWORK',
      reason: `${chainMeta.name} is disabled (VITE_ENABLE_L2=false). Switch to Ethereum Mainnet.`,
    };
  }

  if (chainMeta.family === 'evm' && !getMarketplaceContractForChain(chain, cfg)) {
    const label = chain === 'ethereum' ? 'Ethereum' : chainMeta.name;
    return {
      ok: false,
      code: 'NO_CONTRACT',
      reason: `Marketplace contract isn’t deployed yet, so Buy and Rent are paused on ${label}`,
    };
  }

  const rpcUrl = resolveRpcUrlForChain(chain, cfg);
  const rpcHealth =
    options.rpcHealthyOverride !== undefined
      ? options.rpcHealthyOverride
      : getCachedRpcHealth(chain);

  if (
    !rpcUrl ||
    rpcHealth === false ||
    (chain === 'solana' && !cfg.isDev && !cfg.hasExplicitSolanaRpc)
  ) {
    return {
      ok: false,
      code: 'NO_RPC',
      reason:
        chain === 'solana' && !cfg.isDev && !cfg.hasExplicitSolanaRpc
          ? 'Dedicated VITE_SOLANA_RPC is required for Solana checkout in production.'
          : `${chainMeta.name} RPC endpoint is currently unavailable.`,
    };
  }

  if (options.amountNative !== undefined) {
    const cap =
      chain === 'solana' ? cfg.txCapSol : chain === 'cosmos' ? cfg.txCapAtom : cfg.txCapEvmEth;
    if (!Number.isFinite(options.amountNative) || options.amountNative < 0) {
      return {
        ok: false,
        code: 'OVER_CAP',
        reason: 'Transaction amount must be a non-negative finite number.',
      };
    }
    if (options.amountNative > cap) {
      return {
        ok: false,
        code: 'OVER_CAP',
        reason: `Amount ${String(options.amountNative)} ${chainMeta.nativeSymbol} exceeds per-tx safety cap (${String(cap)} ${chainMeta.nativeSymbol}).`,
      };
    }
  }

  if (options.connected === false) {
    return {
      ok: false,
      code: 'WRONG_NETWORK',
      reason: `Connect a wallet on ${chainMeta.name} to continue.`,
    };
  }

  if (options.connected) {
    if (options.wrongNetwork) {
      return {
        ok: false,
        code: 'WRONG_NETWORK',
        reason: `You’re on ${options.networkName ?? 'an unsupported network'}. Switch to ${chainMeta.name}.`,
      };
    }
    if (options.connectedFamily && options.connectedFamily !== chainMeta.family) {
      const targetWalletHint =
        chainMeta.family === 'evm'
          ? 'an EVM wallet'
          : chainMeta.family === 'solana'
            ? 'a Solana wallet or pick an EVM asset'
            : 'a Cosmos wallet or pick an EVM asset';
      return {
        ok: false,
        code: 'WRONG_NETWORK',
        reason: `This asset settles on ${chainMeta.name}. Connect ${targetWalletHint}.`,
      };
    }
    if (options.connectedChainKey && options.connectedChainKey !== chain) {
      return {
        ok: false,
        code: 'WRONG_NETWORK',
        reason: `Switch connected wallet network to ${chainMeta.name}.`,
      };
    }
  }

  return { ok: true, code: null, reason: null };
}

function parseExpectedHostname(rawOrigin?: string): string | null {
  if (!rawOrigin) return null;
  const trimmed = rawOrigin.trim();
  if (!trimmed) return null;
  try {
    const withScheme = /^[a-zA-Z]+:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
    return new URL(withScheme).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function evaluateOriginSafety(
  params: {
    protocol?: string;
    hostname?: string;
    origin?: string;
    isDev?: boolean;
    publicOrigin?: string;
  } = {},
): OriginSafetyResult {
  const winLoc =
    typeof window !== 'undefined'
      ? {
          protocol: window.location.protocol,
          hostname: window.location.hostname,
          origin: window.location.origin,
          host: window.location.host,
        }
      : {
          protocol: 'https:',
          hostname: 'coren.fun',
          origin: 'https://coren.fun',
          host: 'coren.fun',
        };

  const protocol = params.protocol ?? winLoc.protocol;
  const hostname = (params.hostname ?? winLoc.hostname).toLowerCase();
  const origin = params.origin ?? winLoc.origin;
  const isDevBuild = params.isDev ?? env.isDev;
  const expectedHost = parseExpectedHostname(params.publicOrigin ?? env.publicOrigin);

  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';

  if (isDevBuild || isLocalhost) {
    const cleanHost = origin.replace(/^https?:\/\//i, '');
    return {
      mode: 'dev',
      chipLabel: 'Development',
      displayOrigin: cleanHost || hostname,
      showShield: false,
      canConnectHere: true,
    };
  }

  const isHttps = protocol === 'https:';
  const matchesConfigured = expectedHost !== null && hostname === expectedHost;
  // Never render http:// in production
  const displayOrigin = isHttps ? origin : hostname;

  if (isHttps && matchesConfigured) {
    return {
      mode: 'verified',
      chipLabel: 'Verified origin',
      displayOrigin,
      showShield: true,
      canConnectHere: true,
    };
  }

  return {
    mode: 'unrecognized',
    chipLabel: 'Unrecognised domain',
    displayOrigin,
    showShield: false,
    canConnectHere: false,
  };
}

export function isEvmMainnetChainAllowed(chainId: number, enableL2 = env.enableL2): boolean {
  if (!ALLOWED_EVM_MAINNET_CHAIN_IDS.has(chainId)) return false;
  if (chainId !== 1 && !enableL2) return false;
  return true;
}

export function assertChainCheckoutEnabled(chainKey: ChainKey, cfg: CorenEnv = env): void {
  if (!cfg.checkoutEnabled) {
    throw new ChainUnavailableError(DEMO_REASON);
  }
  const check = canTransact(chainKey, { envOverride: cfg });
  if (!check.ok) {
    throw new ChainUnavailableError(check.reason);
  }
}

export function assertEvmMainnetChainId(chainId: number, enableL2 = env.enableL2): void {
  if (!ALLOWED_EVM_MAINNET_CHAIN_IDS.has(chainId)) {
    throw new MainnetGuardError(
      `Unsupported chainId ${String(chainId)}. Switch to Ethereum Mainnet.`,
    );
  }
  if (chainId !== 1 && !enableL2) {
    throw new MainnetGuardError(
      `L2 chainId ${String(chainId)} is disabled. Switch to Ethereum Mainnet.`,
    );
  }
}

export function assertWithinTxCap(chainKey: ChainKey, amountNative: number): void {
  if (!Number.isFinite(amountNative) || amountNative < 0) {
    throw new CapExceededError('Transaction amount must be a non-negative finite number.');
  }

  let cap: number;
  switch (chainKey) {
    case 'ethereum':
    case 'base':
    case 'polygon':
    case 'robinhood':
      cap = env.txCapEvmEth;
      break;
    case 'solana':
      cap = env.txCapSol;
      break;
    case 'cosmos':
      cap = env.txCapAtom;
      break;
  }

  if (amountNative > cap) {
    throw new CapExceededError(
      `Amount ${String(amountNative)} ${CHAINS[chainKey].nativeSymbol} exceeds per-tx safety cap (${String(cap)} ${CHAINS[chainKey].nativeSymbol}).`,
    );
  }
}
