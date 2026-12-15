import { CHAINS, type ChainKey } from '@/config/chains';
import { WalletError } from '@/wallet/errors';
import { parseDecimalToSmallestUnits } from '@/wallet/fees';
import type {
  EstimateResult,
  SendProgressCallbacks,
  SendResult,
  TradeRequest,
  WalletAccountInfo,
  WalletAdapter,
  WalletBalance,
  WalletType,
} from '@/wallet/types';

export async function loadWalletAdapter(walletType: WalletType): Promise<WalletAdapter> {
  switch (walletType) {
    case 'metamask': {
      const { EvmWalletAdapter } = await import('@/wallet/evm');
      return new EvmWalletAdapter();
    }
    case 'phantom': {
      const { SolanaWalletAdapter } = await import('@/wallet/solana');
      return new SolanaWalletAdapter();
    }
    case 'keplr': {
      const { CosmosWalletAdapter } = await import('@/wallet/cosmos');
      return new CosmosWalletAdapter();
    }
  }
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${String(Date.now())}-${Math.random().toString(36).slice(2, 10)}`;
}

export function toTradeRequest(params: {
  action: TradeRequest['action'];
  chainKey: ChainKey;
  title: string;
  subtitle: string;
  amountNativeDecimal: string | number;
  recipientAddress: string;
  listingId?: string;
  durationHours?: number;
  hourlyRateDecimal?: string | number;
  rentable?: boolean;
  idempotencyKey?: string;
}): TradeRequest {
  const decimals = CHAINS[params.chainKey].decimals;
  const amountStr =
    typeof params.amountNativeDecimal === 'number'
      ? params.amountNativeDecimal.toFixed(decimals)
      : params.amountNativeDecimal;

  const rateStr =
    params.hourlyRateDecimal !== undefined
      ? typeof params.hourlyRateDecimal === 'number'
        ? params.hourlyRateDecimal.toFixed(decimals)
        : params.hourlyRateDecimal
      : undefined;

  return {
    action: params.action,
    chainKey: params.chainKey,
    title: params.title,
    subtitle: params.subtitle,
    amountSmallest: parseDecimalToSmallestUnits(amountStr, decimals),
    recipientAddress: params.recipientAddress,
    listingId: params.listingId,
    durationHours: params.durationHours,
    hourlyRateSmallest: rateStr ? parseDecimalToSmallestUnits(rateStr, decimals) : undefined,
    rentable: params.rentable,
    idempotencyKey: params.idempotencyKey ?? createIdempotencyKey(),
  };
}

export async function estimateWithAdapter(
  adapter: WalletAdapter,
  request: TradeRequest,
  session: WalletAccountInfo | null,
): Promise<EstimateResult> {
  if (!session) {
    throw new WalletError(
      'PROVIDER_MISSING',
      `Connect ${CHAINS[request.chainKey].name} wallet to simulate this transaction.`,
    );
  }
  if (session.chainKey !== request.chainKey) {
    const targetChain = CHAINS[request.chainKey];
    const walletHint =
      targetChain.family === 'evm'
        ? 'an EVM wallet'
        : targetChain.family === 'solana'
          ? 'a Solana wallet or pick an EVM asset'
          : 'a Cosmos wallet or pick an EVM asset';
    throw new WalletError(
      'MAINNET_REQUIRED',
      session.family !== targetChain.family
        ? `This asset settles on ${targetChain.name}. Connect ${walletHint}.`
        : `Connected wallet is on ${CHAINS[session.chainKey].name}, but this asset settles on ${targetChain.name}.`,
    );
  }
  return adapter.estimate(request, session.address);
}

export async function sendWithAdapter(
  adapter: WalletAdapter,
  request: TradeRequest,
  session: WalletAccountInfo | null,
  callbacks: SendProgressCallbacks,
): Promise<SendResult> {
  if (!session) {
    throw new WalletError('PROVIDER_MISSING', 'No connected mainnet wallet.');
  }
  return adapter.send(request, session.address, callbacks);
}

export async function fetchWalletBalance(
  adapter: WalletAdapter,
  session: WalletAccountInfo,
): Promise<WalletBalance> {
  return adapter.getBalance(session.address, session.chainKey);
}
