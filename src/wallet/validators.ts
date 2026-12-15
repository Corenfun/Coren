import type { ChainFamily } from '@/config/chains';
import { FEE_RECIPIENTS } from '@/config/fees';
import { validateCosmosAddress } from '@/wallet/cosmosValidators';
import { type AddressValidationResult, validateEvmAddress } from '@/wallet/evmValidators';
import { validateSolanaAddress } from '@/wallet/solanaValidators';

export type { AddressValidationResult };
export { validateEvmAddress, validateSolanaAddress, validateCosmosAddress };

export function validateChainFeeRecipient(family: ChainFamily): AddressValidationResult {
  const addr = FEE_RECIPIENTS[family];
  switch (family) {
    case 'evm':
      return validateEvmAddress(addr);
    case 'solana':
      return validateSolanaAddress(addr);
    case 'cosmos':
      return validateCosmosAddress(addr, 'cosmos');
  }
}
