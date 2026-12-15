import { create } from 'zustand';
import type { ToastItem, ToastTone } from '@/components/Toast';
import { CHAINS, type ChainFamily, type ChainKey } from '@/config/chains';
import type { Asset, Fee } from '@/lib/data';
import {
  createIdempotencyKey,
  fetchWalletBalance,
  loadWalletAdapter,
  toTradeRequest,
} from '@/wallet/actions';
import { DEMO_REASON, env } from '@/config/env';
import { getFeeBps, getFeeRecipient } from '@/config/fees';
import {
  calculateTradeBreakdownBigInt,
  estimateNetworkFeeNative,
  formatSmallestUnits,
  parseDecimalToSmallestUnits,
} from '@/wallet/fees';
import type {
  EstimateResult,
  TradeRequest,
  WalletAdapter,
  WalletBalance,
  WalletConnectionStatus,
  WalletType,
} from '@/wallet/types';

export interface WalletSession {
  walletType: WalletType;
  chainKey: ChainKey;
  family: ChainFamily;
  address: string;
  providerName: string;
  blockNumber?: number;
  balanceLabel?: string;
  chainId?: number;
  networkName?: string;
  wrongNetwork?: boolean;
}

export type CheckoutActionType = 'buy' | 'sell' | 'rent' | 'extend' | 'end-rental' | 'payout';

export interface CheckoutIntent {
  action: CheckoutActionType;
  title: string;
  subtitle: string;
  chain: ChainKey;
  amountNative: number;
  nativeSymbol: 'ETH' | 'SOL' | 'ATOM';
  fee: Fee;
  recipientAddress?: string;
  listingId?: string;
  durationHours?: number;
  hourlyRateNative?: number;
  rentable?: boolean;
  idempotencyKey?: string;
  metadata?: Record<string, string | number | boolean>;
}

export type CheckoutStep = 'review' | 'sign' | 'pending' | 'confirmed' | 'failed';

export interface CheckoutState {
  intent: CheckoutIntent;
  idempotencyKey: string;
  step: CheckoutStep;
  txHash: string | null;
  confirmations: number;
  finalityLabel: string | null;
  startedAtMs: number | null;
  estimate: EstimateResult | null;
  estimating: boolean;
  estimateError: string | null;
  errorMessage: string | null;
}

const STORAGE_KEY = 'coren:wallet:session';
const CONNECT_TIMEOUT_MS = 30_000;
const submittedKeys = new Set<string>();
let activeAdapter: WalletAdapter | null = null;
let unsubscribeEvents: (() => void) | null = null;
let connectAttemptSeq = 0;
let connectTimeoutHandle: ReturnType<typeof setTimeout> | null = null;

function clearConnectTimeout(): void {
  if (connectTimeoutHandle !== null) {
    clearTimeout(connectTimeoutHandle);
    connectTimeoutHandle = null;
  }
}

function savePersistedSession(walletType: WalletType, address: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ walletType, address }));
    }
  } catch {
    // Ignore storage restriction errors
  }
}

function clearPersistedSession(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export function readPersistedSession(): { walletType: WalletType; address: string } | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { walletType?: unknown; address?: unknown };
    if (
      (parsed.walletType === 'metamask' ||
        parsed.walletType === 'phantom' ||
        parsed.walletType === 'keplr') &&
      typeof parsed.address === 'string' &&
      parsed.address.length > 0
    ) {
      return { walletType: parsed.walletType, address: parsed.address };
    }
  } catch {
    return null;
  }
  return null;
}

export interface WalletUiState {
  status: WalletConnectionStatus;
  walletType: WalletType | null;
  chain: ChainKey | null;
  address: string | null;
  balance: WalletBalance | null;
  pendingTx: string | null;
  error: string | null;

  session: WalletSession | null;
  connectModalOpen: boolean;
  connecting: boolean;
  connectingWallet: WalletType | null;
  walletErrors: Partial<Record<WalletType, string>>;
  errorMessage: string | null;
  checkout: CheckoutState | null;
  toasts: readonly ToastItem[];

  openConnectModal: () => void;
  closeConnectModal: () => void;
  setConnecting: (connecting: boolean) => void;
  setSession: (session: WalletSession | null) => void;
  setError: (message: string | null) => void;

  connect: (walletType: WalletType, silent?: boolean) => Promise<void>;
  cancelConnect: () => void;
  switchNetworkToMainnet: (targetChainKey?: ChainKey) => Promise<void>;
  disconnect: () => Promise<void>;
  refreshBalance: () => Promise<void>;
  buy: (asset: Asset) => void;
  sell: (params: {
    assetType: string;
    capacity: number;
    quantity: number;
    priceNative: number;
    chain: ChainKey;
    durationDays: number;
    rentable: boolean;
    dailyRateNative?: number;
  }) => void;
  rent: (params: { asset: Asset; durationHours: number; subtotalNative: number; fee: Fee }) => void;
  openCheckout: (intent: CheckoutIntent) => void;
  updateCheckout: (patch: Partial<CheckoutState>) => void;
  closeCheckout: () => void;
  simulateActiveCheckout: () => Promise<void>;
  executeActiveCheckout: () => Promise<void>;
  pushToast: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: string) => void;
}

function buildTradeRequestFromIntent(intent: CheckoutIntent, idempotencyKey: string): TradeRequest {
  const chainFamily =
    intent.chain === 'solana' ? 'solana' : intent.chain === 'cosmos' ? 'cosmos' : 'evm';
  return toTradeRequest({
    action: intent.action === 'payout' ? 'buy' : intent.action,
    chainKey: intent.chain,
    title: intent.title,
    subtitle: intent.subtitle,
    amountNativeDecimal: intent.amountNative,
    recipientAddress: intent.recipientAddress ?? getFeeRecipient(chainFamily),
    listingId: intent.listingId,
    durationHours: intent.durationHours,
    hourlyRateDecimal: intent.hourlyRateNative,
    rentable: intent.rentable,
    idempotencyKey,
  });
}

export const useWalletStore = create<WalletUiState>((set, get) => ({
  status: 'idle',
  walletType: null,
  chain: null,
  address: null,
  balance: null,
  pendingTx: null,
  error: null,

  session: null,
  connectModalOpen: false,
  connecting: false,
  connectingWallet: null,
  walletErrors: {},
  errorMessage: null,
  checkout: null,
  toasts: [],

  openConnectModal: () => {
    set({ connectModalOpen: true, errorMessage: null, error: null, walletErrors: {} });
  },
  closeConnectModal: () => {
    connectAttemptSeq += 1;
    clearConnectTimeout();
    set({
      connectModalOpen: false,
      connecting: false,
      connectingWallet: null,
      status: get().session ? 'connected' : 'idle',
    });
  },
  cancelConnect: () => {
    connectAttemptSeq += 1;
    clearConnectTimeout();
    set({
      connecting: false,
      connectingWallet: null,
      status: get().session ? 'connected' : 'idle',
      walletErrors: {},
      errorMessage: null,
      error: null,
    });
  },
  setConnecting: (connecting) => {
    set({ connecting, status: connecting ? 'connecting' : get().status });
  },
  setSession: (session) => {
    set({
      session,
      status: session ? 'connected' : 'idle',
      walletType: session?.walletType ?? null,
      chain: session?.chainKey ?? null,
      address: session?.address ?? null,
      connectModalOpen: false,
      connecting: false,
      errorMessage: null,
      error: null,
    });
  },
  setError: (errorMessage) => {
    set({
      errorMessage,
      error: errorMessage,
      connecting: false,
      status: errorMessage ? 'error' : get().status,
    });
  },

  async connect(walletType, silent = false) {
    const attemptId = ++connectAttemptSeq;
    clearConnectTimeout();

    // Only one active wallet at a time: disconnect any previous adapter first
    if (activeAdapter) {
      unsubscribeEvents?.();
      unsubscribeEvents = null;
      await activeAdapter.disconnect();
      activeAdapter = null;
    }

    if (attemptId !== connectAttemptSeq) return;

    set({
      status: 'connecting',
      connecting: true,
      connectingWallet: walletType,
      errorMessage: null,
      error: null,
      walletErrors: {},
    });
    try {
      const adapter = await loadWalletAdapter(walletType);
      if (attemptId !== connectAttemptSeq) return;

      const timedConnect = new Promise<Awaited<ReturnType<typeof adapter.connect>>>(
        (resolve, reject) => {
          connectTimeoutHandle = setTimeout(() => {
            reject(new Error('CONNECT_TIMEOUT'));
          }, CONNECT_TIMEOUT_MS);

          void adapter.connect(silent).then(
            (res) => {
              clearConnectTimeout();
              resolve(res);
            },
            (err: unknown) => {
              clearConnectTimeout();
              reject(err instanceof Error ? err : new Error(String(err)));
            },
          );
        },
      );

      const acct = await timedConnect;
      if (attemptId !== connectAttemptSeq) {
        await adapter.disconnect().catch(() => undefined);
        return;
      }
      activeAdapter = adapter;

      if (adapter.subscribe) {
        unsubscribeEvents = adapter.subscribe({
          onAccountChange: (nextAddress) => {
            if (!nextAddress) {
              void get().disconnect();
            } else {
              const cur = get().session;
              if (cur) {
                const updated = { ...cur, address: nextAddress };
                savePersistedSession(updated.walletType, nextAddress);
                set({ session: updated, address: nextAddress });
                void get().refreshBalance();
              }
            }
          },
          onChainChange: (nextChain, meta) => {
            const cur = get().session;
            if (cur) {
              set({
                session: {
                  ...cur,
                  chainKey: nextChain,
                  chainId: meta?.chainId ?? cur.chainId,
                  networkName: meta?.networkName ?? cur.networkName,
                  wrongNetwork: meta?.wrongNetwork ?? false,
                },
                chain: nextChain,
              });
              void get().refreshBalance();
            }
          },
          onDisconnect: () => {
            void get().disconnect();
          },
        });
      }

      savePersistedSession(acct.walletType, acct.address);
      const nextSession: WalletSession = {
        walletType: acct.walletType,
        chainKey: acct.chainKey,
        family: acct.family,
        address: acct.address,
        providerName: acct.providerName,
        blockNumber: acct.blockNumber,
        chainId: acct.chainId,
        networkName: acct.networkName,
        wrongNetwork: acct.wrongNetwork ?? false,
      };
      set({
        status: 'connected',
        walletType: acct.walletType,
        chain: acct.chainKey,
        address: acct.address,
        session: nextSession,
        connectModalOpen: false,
        connecting: false,
        connectingWallet: null,
        walletErrors: {},
        errorMessage: null,
        error: null,
      });

      await get().refreshBalance();
    } catch (err) {
      clearConnectTimeout();
      if (attemptId !== connectAttemptSeq) {
        return;
      }
      const rawMsg = err instanceof Error ? err.message : 'Failed to connect wallet.';
      if (rawMsg === 'CONNECT_TIMEOUT') {
        set({
          status: get().session ? 'connected' : 'idle',
          connecting: false,
          connectingWallet: null,
          walletErrors: {},
          errorMessage: null,
          error: null,
        });
        if (!silent) {
          get().pushToast('Wallet connection timed out after 30s. Try again.', 'warn');
        }
        return;
      }
      if (!silent) {
        set((state) => ({
          status: 'error',
          connecting: false,
          connectingWallet: null,
          walletErrors: { ...state.walletErrors, [walletType]: rawMsg },
          errorMessage: rawMsg,
          error: rawMsg,
        }));
      } else {
        set({ status: 'idle', connecting: false, connectingWallet: null });
      }
    }
  },

  async switchNetworkToMainnet(targetChainKey: ChainKey = 'ethereum') {
    const { session } = get();
    if (!session || !activeAdapter?.switchToMainnet) return;
    const targetChain = CHAINS[targetChainKey];
    try {
      await activeAdapter.switchToMainnet(targetChainKey);
      set({
        session: {
          ...session,
          chainKey: targetChainKey,
          chainId: typeof targetChain.id === 'number' ? targetChain.id : session.chainId,
          networkName: targetChain.name,
          wrongNetwork: false,
        },
        chain: targetChainKey,
      });
      await get().refreshBalance();
      if (get().checkout) {
        await get().simulateActiveCheckout();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Could not switch to ${targetChain.name}.`;
      get().pushToast(msg, 'danger');
    }
  },

  async disconnect() {
    unsubscribeEvents?.();
    unsubscribeEvents = null;
    if (activeAdapter) {
      await activeAdapter.disconnect().catch(() => undefined);
      activeAdapter = null;
    }
    clearPersistedSession();
    set({
      status: 'idle',
      walletType: null,
      chain: null,
      address: null,
      balance: null,
      pendingTx: null,
      error: null,
      session: null,
      errorMessage: null,
    });
  },

  async refreshBalance() {
    const { session } = get();
    if (!session || !activeAdapter) return;
    try {
      const bal = await fetchWalletBalance(activeAdapter, {
        walletType: session.walletType,
        chainKey: session.chainKey,
        family: session.family,
        address: session.address,
        providerName: session.providerName,
      });
      set({
        balance: bal,
        session: { ...session, balanceLabel: bal.formatted },
      });
    } catch {
      // Balance polling errors should remain silent
    }
  },

  buy(asset) {
    const decimals = CHAINS[asset.chain].decimals;
    const amountSmallest = parseDecimalToSmallestUnits(
      Math.max(0, asset.priceNative).toFixed(decimals),
      decimals,
    );
    const breakdown = calculateTradeBreakdownBigInt('buy', amountSmallest, asset.chain);
    const feeNum = Number(formatSmallestUnits(breakdown.feeSmallest, decimals, 6));
    const networkFeeEstimateNative = estimateNetworkFeeNative(asset.chain);
    const buyerPaysNative = Number(formatSmallestUnits(breakdown.buyerPaysSmallest, decimals, 6));
    get().openCheckout({
      action: 'buy',
      title: `Acquire ${asset.name}`,
      subtitle: `${String(asset.capacityValue)} ${asset.capacityUnit} · ${asset.facility}`,
      chain: asset.chain,
      amountNative: asset.priceNative,
      nativeSymbol: asset.nativeSymbol,
      recipientAddress: asset.sellerAddress,
      listingId: asset.listingId,
      fee: {
        platformFeeBps: getFeeBps('buy'),
        platformFeeNative: feeNum,
        networkFeeEstimateNative,
        totalNative: Number((buyerPaysNative + networkFeeEstimateNative).toFixed(6)),
        nativeSymbol: asset.nativeSymbol,
      },
    });
  },

  sell(params) {
    const symbol: 'ETH' | 'SOL' | 'ATOM' =
      params.chain === 'solana' ? 'SOL' : params.chain === 'cosmos' ? 'ATOM' : 'ETH';
    const decimals = CHAINS[params.chain].decimals;
    const amountSmallest = parseDecimalToSmallestUnits(
      Math.max(0, params.priceNative).toFixed(decimals),
      decimals,
    );
    const breakdown = calculateTradeBreakdownBigInt('sell', amountSmallest, params.chain);
    const feeEst = Number(formatSmallestUnits(breakdown.feeSmallest, decimals, 6));
    const networkFeeEstimateNative = estimateNetworkFeeNative(params.chain);
    get().openCheckout({
      action: 'sell',
      title: `List ${params.assetType} Capacity`,
      subtitle: `${String(params.quantity)} × ${String(params.capacity)} units · ${String(params.durationDays)}d`,
      chain: params.chain,
      amountNative: params.priceNative,
      nativeSymbol: symbol,
      rentable: params.rentable,
      hourlyRateNative: params.dailyRateNative ? params.dailyRateNative / 24 : undefined,
      fee: {
        platformFeeBps: getFeeBps('sell'),
        platformFeeNative: feeEst,
        networkFeeEstimateNative,
        totalNative: params.priceNative,
        nativeSymbol: symbol,
      },
    });
  },

  rent({ asset, durationHours, subtotalNative, fee }) {
    get().openCheckout({
      action: 'rent',
      title: `Lease ${asset.name}`,
      subtitle: `${String(durationHours)}h dispatch allocation · ${asset.facility}`,
      chain: asset.chain,
      amountNative: subtotalNative,
      nativeSymbol: asset.nativeSymbol,
      recipientAddress: asset.sellerAddress,
      listingId: asset.listingId,
      durationHours,
      fee,
    });
  },

  openCheckout(intent) {
    if (!env.checkoutEnabled) {
      get().pushToast(DEMO_REASON, 'warn');
      return;
    }
    const idempotencyKey = intent.idempotencyKey ?? createIdempotencyKey();
    set({
      checkout: {
        intent,
        idempotencyKey,
        step: 'review',
        txHash: null,
        confirmations: 0,
        finalityLabel: null,
        startedAtMs: null,
        estimate: null,
        estimating: false,
        estimateError: null,
        errorMessage: null,
      },
    });
    void get().simulateActiveCheckout();
  },

  updateCheckout(patch) {
    set((state) => (state.checkout ? { checkout: { ...state.checkout, ...patch } } : state));
  },

  closeCheckout() {
    set((state) => {
      if (state.checkout?.step === 'pending') {
        return state;
      }
      return { checkout: null };
    });
  },

  async simulateActiveCheckout() {
    const { checkout, session } = get();
    if (!checkout || !session || !activeAdapter) return;
    if (session.chainKey !== checkout.intent.chain) {
      const targetChain = CHAINS[checkout.intent.chain];
      const walletHint =
        targetChain.family === 'evm'
          ? 'an EVM wallet'
          : targetChain.family === 'solana'
            ? 'a Solana wallet or pick an EVM asset'
            : 'a Cosmos wallet or pick an EVM asset';
      get().updateCheckout({
        estimating: false,
        estimateError:
          session.family !== targetChain.family
            ? `This asset settles on ${targetChain.name}. Connect ${walletHint}.`
            : `Connected wallet is on ${CHAINS[session.chainKey].name}; switch to ${targetChain.name}.`,
      });
      return;
    }

    get().updateCheckout({ estimating: true, estimateError: null });
    try {
      const req = buildTradeRequestFromIntent(checkout.intent, checkout.idempotencyKey);
      const est = await activeAdapter.estimate(req, session.address);
      get().updateCheckout({ estimate: est, estimating: false, estimateError: null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pre-sign simulation failed.';
      get().updateCheckout({ estimate: null, estimating: false, estimateError: msg });
    }
  },

  async executeActiveCheckout() {
    const { checkout, session } = get();
    if (!checkout || !session || !activeAdapter) return;
    if (submittedKeys.has(checkout.idempotencyKey)) {
      return;
    }
    submittedKeys.add(checkout.idempotencyKey);

    get().updateCheckout({ step: 'sign', errorMessage: null });
    try {
      const req = buildTradeRequestFromIntent(checkout.intent, checkout.idempotencyKey);
      const res = await activeAdapter.send(req, session.address, {
        onPending: (txHash) => {
          set({ pendingTx: txHash });
          get().updateCheckout({
            step: 'pending',
            txHash,
            confirmations: 0,
            finalityLabel: 'Pending',
            startedAtMs: Date.now(),
          });
        },
        onConfirmations: (confirmations, finalityLabel) => {
          get().updateCheckout({
            confirmations,
            finalityLabel: finalityLabel ?? null,
          });
        },
      });
      set({ pendingTx: null });
      get().updateCheckout({
        step: 'confirmed',
        txHash: res.txHash,
        confirmations: res.confirmations,
      });
      await get().refreshBalance();
      get().pushToast(`${checkout.intent.title} confirmed on mainnet.`, 'ok');
    } catch (err) {
      submittedKeys.delete(checkout.idempotencyKey);
      set({ pendingTx: null });
      const msg = err instanceof Error ? err.message : 'Transaction failed.';
      get().updateCheckout({ step: 'failed', errorMessage: msg });
    }
  },

  pushToast(message, tone = 'info') {
    const id = `${String(Date.now())}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, message, tone }],
    }));
  },

  dismissToast(id) {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
}));
