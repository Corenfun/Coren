import type { ChainFamily } from '@/config/chains';
import { env } from '@/config/env';

export type SettlementAction = 'buy' | 'sell' | 'rent';

export const FEE_BPS: Record<SettlementAction, number> = {
  buy: 100, // 1.00% charged on top of price
  sell: 100, // 1.00% deducted from seller proceeds
  rent: 250, // 2.50% charged on top of total rent amount
};

export const FEE_POLICY_COPY: Record<SettlementAction, string> = {
  buy: 'BUY fee (1.00%) is charged on top of the price.',
  sell: 'SELL fee (1.00%) is deducted from the seller’s proceeds.',
  rent: 'RENT fee (2.50%) is charged on the total rent amount on top.',
};

const DEFAULT_FEE_RECIPIENTS: Record<ChainFamily, string> = {
  evm: '0xf7674b8997D45E483400A0c725d6FF75CCaA45Ca',
  solana: '4LNxsnc3UEnsHi5BmYux3wr6tQsHZcqpSi7WN11tg86U',
  cosmos: 'cosmos1llm7q80xmxl3hj6sqrlyne5hr4epaseme3cwe3',
};

export const FEE_RECIPIENTS: Record<ChainFamily, string> = {
  evm: env.feeRecipientEvmOverride ?? DEFAULT_FEE_RECIPIENTS.evm,
  solana: env.feeRecipientSolOverride ?? DEFAULT_FEE_RECIPIENTS.solana,
  cosmos: env.feeRecipientCosmosOverride ?? DEFAULT_FEE_RECIPIENTS.cosmos,
};

export interface FeeRecipientValidation {
  valid: boolean;
  address: string;
  reason: string | null;
}

const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/**
 * Decodes Base58 synchronously at startup to verify exact 32-byte Solana Ed25519 public key length.
 */
function decodeBase58Bytes(input: string): Uint8Array | null {
  if (!BASE58_RE.test(input)) return null;
  const bytes: number[] = [0];
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i] ?? '';
    const value = BASE58_ALPHABET.indexOf(ch);
    if (value < 0) return null;
    let carry = value;
    for (let j = 0; j < bytes.length; j += 1) {
      carry += (bytes[j] ?? 0) * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (let i = 0; i < input.length && input[i] === '1'; i += 1) {
    bytes.push(0);
  }
  return new Uint8Array(bytes.reverse());
}

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH32_GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3] as const;

function bech32Polymod(values: number[]): number {
  let chk = 1;
  for (const v of values) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i += 1) {
      if ((top >> i) & 1) {
        chk ^= BECH32_GENERATOR[i] ?? 0;
      }
    }
  }
  return chk;
}

function bech32HrpExpand(hrp: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < hrp.length; i += 1) out.push(hrp.charCodeAt(i) >> 5);
  out.push(0);
  for (let i = 0; i < hrp.length; i += 1) out.push(hrp.charCodeAt(i) & 31);
  return out;
}

/**
 * Pure-TS BIP-173 bech32 checksum decoder so startup validation loads zero heavy Cosmos SDKs.
 */
function decodeBech32(address: string): { prefix: string; byteLength: number } | null {
  if (address.length < 8 || address.length > 90) return null;
  const lower = address.toLowerCase();
  if (address !== lower && address !== address.toUpperCase()) return null;
  const sep = lower.lastIndexOf('1');
  if (sep < 1 || sep + 7 > lower.length) return null;
  const prefix = lower.slice(0, sep);
  const dataPart = lower.slice(sep + 1);
  const words: number[] = [];
  for (let i = 0; i < dataPart.length; i += 1) {
    const val = BECH32_CHARSET.indexOf(dataPart[i] ?? '');
    if (val < 0) return null;
    words.push(val);
  }
  if (bech32Polymod([...bech32HrpExpand(prefix), ...words]) !== 1) return null;
  const payloadWords = words.slice(0, -6);
  const byteLength = Math.floor((payloadWords.length * 5) / 8);
  return { prefix, byteLength };
}

/**
 * Synchronous startup format & checksum validation (heavy SDKs ethers/solana also re-verify in wallet/validators.ts).
 */
export function validateFeeRecipientsStartup(
  recipients: Record<ChainFamily, string> = FEE_RECIPIENTS,
): Record<ChainFamily, FeeRecipientValidation> {
  const evmOk = /^0x[a-fA-F0-9]{40}$/.test(recipients.evm);
  const solBytes = decodeBase58Bytes(recipients.solana);
  const solOk = solBytes !== null && solBytes.length === 32;

  const decodedCosmos = decodeBech32(recipients.cosmos);
  const cosmosOk =
    decodedCosmos !== null && decodedCosmos.prefix === 'cosmos' && decodedCosmos.byteLength === 20;
  const cosmosReason = cosmosOk
    ? null
    : decodedCosmos && decodedCosmos.prefix !== 'cosmos'
      ? 'Cosmos fee address must use bech32 prefix "cosmos".'
      : 'Cosmos fee address failed bech32 decoding.';

  return {
    evm: {
      valid: evmOk,
      address: recipients.evm,
      reason: evmOk ? null : 'Invalid EVM fee recipient address configured.',
    },
    solana: {
      valid: solOk,
      address: recipients.solana,
      reason: solOk ? null : 'Invalid Solana fee recipient address (expected 32-byte PublicKey).',
    },
    cosmos: {
      valid: cosmosOk,
      address: recipients.cosmos,
      reason: cosmosOk ? null : cosmosReason,
    },
  };
}

export const FEE_RECIPIENT_STATUS = validateFeeRecipientsStartup();

export function getFeeBps(action: SettlementAction): number {
  return FEE_BPS[action];
}

export function getFeeRecipient(family: ChainFamily): string {
  return FEE_RECIPIENTS[family];
}
