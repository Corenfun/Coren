import { getAddress } from 'ethers';

export interface AddressValidationResult {
  valid: boolean;
  normalized: string | null;
  reason: string | null;
}

/**
 * Validates EVM addresses via ethers.getAddress (rejects invalid mixed-case EIP-55 checksums).
 */
export function validateEvmAddress(address: string): AddressValidationResult {
  try {
    const checksummed = getAddress(address);
    return { valid: true, normalized: checksummed, reason: null };
  } catch {
    return {
      valid: false,
      normalized: null,
      reason: `Invalid EVM address or EIP-55 checksum: ${address}`,
    };
  }
}
