import { PublicKey } from '@solana/web3.js';
import type { AddressValidationResult } from '@/wallet/evmValidators';

/**
 * Validates Solana addresses via new PublicKey() and an explicit 32-byte length check.
 */
export function validateSolanaAddress(address: string): AddressValidationResult {
  try {
    const pk = new PublicKey(address);
    const bytes = pk.toBytes();
    if (bytes.length !== 32) {
      return {
        valid: false,
        normalized: null,
        reason: `Solana PublicKey must be 32 bytes (got ${String(bytes.length)}).`,
      };
    }
    return { valid: true, normalized: pk.toBase58(), reason: null };
  } catch {
    return {
      valid: false,
      normalized: null,
      reason: `Invalid Solana PublicKey: ${address}`,
    };
  }
}
