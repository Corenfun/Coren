import { CHAINS, type ChainKey } from '@/config/chains';
import { getFeeBps, getFeeRecipient, type SettlementAction } from '@/config/fees';

export interface BigIntFeeBreakdown {
  action: SettlementAction;
  bps: number;
  baseAmountSmallest: bigint;
  feeSmallest: bigint;
  buyerPaysSmallest: bigint;
  sellerReceivesSmallest: bigint;
  feeRecipient: string;
}

/**
 * Computes protocol fee strictly with BigInt integer floor division:
 * fee = floor(amount * bps / 10_000) in smallest units (wei / lamports / uatom).
 */
export function computeFeeBigInt(amountSmallest: bigint, bps: number): bigint {
  if (amountSmallest <= 0n || bps <= 0) return 0n;
  return (amountSmallest * BigInt(bps)) / 10_000n;
}

export function calculateTradeBreakdownBigInt(
  action: SettlementAction,
  amountSmallest: bigint,
  chainKey: ChainKey,
): BigIntFeeBreakdown {
  const bps = getFeeBps(action);
  const feeSmallest = computeFeeBigInt(amountSmallest, bps);
  const feeRecipient = getFeeRecipient(CHAINS[chainKey].family);

  if (action === 'buy') {
    return {
      action,
      bps,
      baseAmountSmallest: amountSmallest,
      feeSmallest,
      buyerPaysSmallest: amountSmallest + feeSmallest,
      sellerReceivesSmallest: amountSmallest,
      feeRecipient,
    };
  }

  if (action === 'sell') {
    return {
      action,
      bps,
      baseAmountSmallest: amountSmallest,
      feeSmallest,
      buyerPaysSmallest: amountSmallest,
      sellerReceivesSmallest: amountSmallest - feeSmallest,
      feeRecipient,
    };
  }

  // Rent: fee charged on top of total rent amount
  return {
    action,
    bps,
    baseAmountSmallest: amountSmallest,
    feeSmallest,
    buyerPaysSmallest: amountSmallest + feeSmallest,
    sellerReceivesSmallest: amountSmallest,
    feeRecipient,
  };
}

/**
 * Parses a decimal string into BigInt smallest units without floating-point arithmetic.
 */
export function parseDecimalToSmallestUnits(raw: string, decimals: number): bigint {
  const trimmed = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) {
    throw new Error(`Invalid numeric amount: ${raw}`);
  }
  const parts = trimmed.split('.');
  const whole = parts[0] ?? '0';
  const frac = (parts[1] ?? '').slice(0, decimals).padEnd(decimals, '0');
  return BigInt(`${whole}${frac}`);
}

export function formatSmallestUnits(
  amount: bigint,
  decimals: number,
  maxFractionDigits = 6,
): string {
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const rem = abs % base;
  if (rem === 0n) {
    return `${negative ? '-' : ''}${whole.toString()}`;
  }
  const fracFull = rem.toString().padStart(decimals, '0').slice(0, maxFractionDigits);
  const fracTrimmed = fracFull.replace(/0+$/, '');
  return fracTrimmed
    ? `${negative ? '-' : ''}${whole.toString()}.${fracTrimmed}`
    : `${negative ? '-' : ''}${whole.toString()}`;
}

export interface FeeBreakdown {
  subtotal: number;
  feeAmount: number;
  total: number;
  feeBps: number;
}

export function estimateNetworkFeeNative(chain: ChainKey): number {
  switch (chain) {
    case 'solana':
      return 0.000005;
    case 'cosmos':
      return 0.005;
    case 'robinhood':
    case 'base':
      return 0.00004;
    case 'polygon':
      return 0.01;
    case 'ethereum':
      return 0.0014;
  }
}

export function calculateSettlementFees(subtotal: number, action: SettlementAction): FeeBreakdown {
  const feeBps = getFeeBps(action);
  const feeAmount = (subtotal * feeBps) / 10_000;
  return {
    subtotal,
    feeAmount,
    total: subtotal + feeAmount,
    feeBps,
  };
}
