export type WalletErrorCode =
  | 'PROVIDER_MISSING'
  | 'USER_REJECTED'
  | 'INSUFFICIENT_FUNDS'
  | 'NONCE_CONFLICT'
  | 'RPC_RATE_LIMIT'
  | 'WALLET_LOCKED'
  | 'MAINNET_REQUIRED'
  | 'CHAIN_DISABLED'
  | 'CONTRACT_PAUSED'
  | 'LISTING_INACTIVE'
  | 'SIMULATION_FAILED'
  | 'TX_CAP_EXCEEDED'
  | 'RPC_ERROR';

export class WalletError extends Error {
  readonly code: WalletErrorCode;
  readonly retryable: boolean;
  readonly installUrl?: string;

  constructor(
    code: WalletErrorCode,
    message: string,
    options: { retryable?: boolean; installUrl?: string } = {},
  ) {
    super(message);
    this.name = 'WalletError';
    this.code = code;
    this.retryable = options.retryable ?? false;
    this.installUrl = options.installUrl;
  }
}

export class MainnetGuardError extends WalletError {
  constructor(message = 'Switch to Ethereum Mainnet') {
    super('MAINNET_REQUIRED', message);
    this.name = 'MainnetGuardError';
  }
}

export class ChainUnavailableError extends WalletError {
  constructor(message: string) {
    super('CHAIN_DISABLED', message);
    this.name = 'ChainUnavailableError';
  }
}

export class CapExceededError extends WalletError {
  constructor(message: string) {
    super('TX_CAP_EXCEEDED', message);
    this.name = 'CapExceededError';
  }
}

export const WALLET_INSTALL_URLS = {
  metamask: 'https://metamask.io/download',
  phantom: 'https://phantom.app/download',
  keplr: 'https://keplr.app/download',
} as const;

export function mapWalletError(
  err: unknown,
  context?: { needed?: string; available?: string },
): WalletError {
  if (err instanceof WalletError) {
    return err;
  }

  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? (err as { code?: unknown }).code
      : undefined;
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  // User rejected (EIP-1193 4001, Phantom "User rejected", Keplr "Request rejected")
  if (
    rawCode === 4001 ||
    rawCode === 'ACTION_REJECTED' ||
    lower.includes('user rejected') ||
    lower.includes('request rejected') ||
    lower.includes('user denied')
  ) {
    return new WalletError('USER_REJECTED', 'Request rejected in your wallet.');
  }

  // Insufficient funds
  if (
    lower.includes('insufficient funds') ||
    lower.includes('insufficient lamports') ||
    lower.includes('attempt to debit an account')
  ) {
    const detail =
      context?.needed && context.available
        ? ` Needed ${context.needed}, available ${context.available}.`
        : '';
    return new WalletError(
      'INSUFFICIENT_FUNDS',
      `Insufficient native balance to cover the amount plus network fee.${detail}`,
    );
  }

  // Nonce / replacement underpriced
  if (
    lower.includes('nonce') ||
    lower.includes('replacement transaction underpriced') ||
    lower.includes('already known')
  ) {
    return new WalletError(
      'NONCE_CONFLICT',
      'Pending transaction nonce conflict or replacement fee too low. Wait or speed up in your wallet.',
      { retryable: true },
    );
  }

  // RPC timeout / rate-limit
  if (
    lower.includes('429') ||
    lower.includes('rate limit') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('network error')
  ) {
    return new WalletError(
      'RPC_RATE_LIMIT',
      'Mainnet RPC timed out or rate-limited. Retry in a moment.',
      { retryable: true },
    );
  }

  // Request already pending (-32002)
  if (
    rawCode === -32002 ||
    lower.includes('already pending') ||
    lower.includes('already processing')
  ) {
    return new WalletError('WALLET_LOCKED', 'Open MetaMask — a request is already waiting');
  }

  // Wallet locked
  if (lower.includes('locked')) {
    return new WalletError('WALLET_LOCKED', 'Wallet is locked. Unlock your wallet and try again.');
  }

  // Contract custom errors surfaced in text form
  if (lower.includes('listingnotactive')) {
    return new WalletError('LISTING_INACTIVE', 'This listing is not live onchain yet');
  }
  if (lower.includes('listingnotrentable')) {
    return new WalletError('SIMULATION_FAILED', 'This listing is not enabled for rent onchain.');
  }
  if (lower.includes('wrongpaymentvalue')) {
    return new WalletError(
      'SIMULATION_FAILED',
      'Payment value mismatch with onchain listing price and fee.',
    );
  }
  if (lower.includes('exceedstxcap')) {
    return new WalletError('TX_CAP_EXCEEDED', 'Amount exceeds onchain per-tx safety cap.');
  }

  // Contract paused
  if (lower.includes('enforcedpause') || lower.includes('paused')) {
    return new WalletError('CONTRACT_PAUSED', 'CorenMarket contract is temporarily paused.');
  }

  // Wrong network / chain mismatch
  if (lower.includes('chain') && (lower.includes('mismatch') || lower.includes('switch'))) {
    return new MainnetGuardError('Switch to Ethereum Mainnet');
  }

  return new WalletError('RPC_ERROR', rawMessage || 'Unexpected wallet or RPC error.', {
    retryable: true,
  });
}
