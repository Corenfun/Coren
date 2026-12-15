import { fromBech32 } from '@cosmjs/encoding';
import type { AddressValidationResult } from '@/wallet/evmValidators';

/**
 * Validates Cosmos addresses via bech32 decode with expected prefix ("cosmos").
 */
export function validateCosmosAddress(
  address: string,
  expectedPrefix = 'cosmos',
): AddressValidationResult {
  try {
    const decoded = fromBech32(address);
    if (decoded.prefix !== expectedPrefix || decoded.data.length !== 20) {
      return {
        valid: false,
        normalized: null,
        reason: `Cosmos address must decode with prefix "${expectedPrefix}".`,
      };
    }
    return { valid: true, normalized: address, reason: null };
  } catch {
    return {
      valid: false,
      normalized: null,
      reason: `Invalid Cosmos bech32 address: ${address}`,
    };
  }
}
