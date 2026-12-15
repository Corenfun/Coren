import type { ChainFamily, ChainKey } from '@/config/chains';
import type { SettlementAction } from '@/config/fees';

export type WalletType = 'metamask' | 'phantom' | 'keplr';

export type WalletConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface WalletAccountInfo {
  walletType: WalletType;
  chainKey: ChainKey;
  family: ChainFamily;
  address: string;
  providerName: string;
  blockNumber?: number;
  chainId?: number;
  networkName?: string;
  wrongNetwork?: boolean;
}

export interface WalletBalance {
  smallestUnit: bigint;
  formatted: string;
  symbol: string;
}

export interface TradeRequest {
  action: SettlementAction | 'extend' | 'end-rental';
  chainKey: ChainKey;
  title: string;
  subtitle: string;
  amountSmallest: bigint;
  recipientAddress: string;
  listingId?: string;
  assetIdBytes32?: string;
  hourlyRateSmallest?: bigint;
  rentable?: boolean;
  durationHours?: number;
  idempotencyKey: string;
}

export interface EstimateResult {
  networkFeeSmallest: bigint;
  networkFeeFormatted: string;
  platformFeeSmallest: bigint;
  platformFeeBps: number;
  feeRecipient: string;
  totalBuyerSmallest: bigint;
  parsedInstructions: readonly string[];
}

export interface SendProgressCallbacks {
  onPending: (txHash: string) => void;
  onConfirmations: (confirmations: number, finalityLabel?: string) => void;
}

export interface SendResult {
  txHash: string;
  confirmations: number;
}

export interface WalletChainChangeMeta {
  chainId?: number;
  networkName?: string;
  wrongNetwork?: boolean;
}

export interface WalletAdapter {
  readonly walletType: WalletType;
  isInstalled(): boolean;
  connect(silent?: boolean): Promise<WalletAccountInfo>;
  disconnect(): Promise<void>;
  getBalance(address: string, chainKey: ChainKey): Promise<WalletBalance>;
  switchToMainnet?(targetChainKey?: ChainKey): Promise<void>;
  estimate(request: TradeRequest, fromAddress: string): Promise<EstimateResult>;
  send(
    request: TradeRequest,
    fromAddress: string,
    callbacks: SendProgressCallbacks,
  ): Promise<SendResult>;
  subscribe?(handlers: {
    onAccountChange: (address: string | null) => void;
    onChainChange: (chainKey: ChainKey, meta?: WalletChainChangeMeta) => void;
    onDisconnect: () => void;
  }): () => void;
}
