import type { ChainKey } from '@/config/chains';
import { z } from 'zod';

export const PUBLIC_FALLBACK_RPCS = {
  ethereum: 'https://ethereum-rpc.publicnode.com',
  robinhood: 'https://rpc.mainnet.chain.robinhood.com',
  solana: 'https://api.mainnet-beta.solana.com',
  cosmos: 'https://cosmos-rpc.publicnode.com:443',
} as const;

const optionalUrlSchema = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val))
  .pipe(z.url().optional());

const optionalEvmAddressSchema = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val))
  .pipe(
    z
      .string()
      .regex(/^0x[a-fA-F0-9]{40}$/, 'Must be a valid 20-byte EVM address')
      .optional(),
  );

const optionalStringSchema = z
  .string()
  .trim()
  .transform((val) => (val === '' ? undefined : val));

const booleanStringSchema = z
  .string()
  .trim()
  .optional()
  .transform((val) => val === 'true');

const positiveNumberSchema = (fallback: number) =>
  z
    .string()
    .trim()
    .optional()
    .transform((val) => {
      if (!val) return fallback;
      const parsed = Number(val);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
    });

const rawEnvSchema = z.object({
  VITE_EVM_RPC_1: optionalUrlSchema,
  VITE_EVM_RPC_8453: optionalUrlSchema,
  VITE_EVM_RPC_137: optionalUrlSchema,
  VITE_EVM_RPC_4663: optionalUrlSchema,
  VITE_SOLANA_RPC: optionalUrlSchema,
  VITE_COSMOS_RPC: optionalUrlSchema,
  VITE_MARKETPLACE_CONTRACT_1: optionalEvmAddressSchema,
  VITE_MARKETPLACE_CONTRACT_8453: optionalEvmAddressSchema,
  VITE_MARKETPLACE_CONTRACT_137: optionalEvmAddressSchema,
  VITE_MARKETPLACE_CONTRACT_4663: optionalEvmAddressSchema,
  VITE_PUBLIC_ORIGIN: optionalStringSchema.optional(),
  VITE_FEE_RECIPIENT_EVM: optionalStringSchema.optional(),
  VITE_FEE_RECIPIENT_SOL: optionalStringSchema.optional(),
  VITE_FEE_RECIPIENT_COSMOS: optionalStringSchema.optional(),
  VITE_ENABLE_L2: booleanStringSchema,
  VITE_CHECKOUT_ENABLED: booleanStringSchema,
  VITE_TX_CAP_EVM_ETH: positiveNumberSchema(0.05),
  VITE_TX_CAP_SOL: positiveNumberSchema(2),
  VITE_TX_CAP_ATOM: positiveNumberSchema(20),
});

export interface ChainAvailability {
  enabled: boolean;
  reason: string | null;
}

export interface CorenEnv {
  evmRpc1: string;
  evmRpc8453: string | undefined;
  evmRpc137: string | undefined;
  evmRpc4663: string;
  solanaRpc: string;
  cosmosRpc: string;
  hasExplicitEvmRpc1: boolean;
  hasExplicitEvmRpc4663: boolean;
  hasExplicitSolanaRpc: boolean;
  hasExplicitCosmosRpc: boolean;
  isDev: boolean;
  marketplaceContract1: string | undefined;
  marketplaceContract8453: string | undefined;
  marketplaceContract137: string | undefined;
  marketplaceContract4663: string | undefined;
  publicOrigin: string | undefined;
  feeRecipientEvmOverride: string | undefined;
  feeRecipientSolOverride: string | undefined;
  feeRecipientCosmosOverride: string | undefined;
  enableL2: boolean;
  /** Real-money checkout. Off unless VITE_CHECKOUT_ENABLED is exactly "true". */
  checkoutEnabled: boolean;
  txCapEvmEth: number;
  txCapSol: number;
  txCapAtom: number;
  availability: {
    evm: ChainAvailability;
    base: ChainAvailability;
    polygon: ChainAvailability;
    robinhood: ChainAvailability;
    solana: ChainAvailability;
    cosmos: ChainAvailability;
  };
}

function safeParseOptionalUrl(value: unknown): string | undefined {
  const result = optionalUrlSchema.safeParse(typeof value === 'string' ? value : '');
  return result.success ? result.data : undefined;
}

function safeParseOptionalAddress(value: unknown): string | undefined {
  const result = optionalEvmAddressSchema.safeParse(typeof value === 'string' ? value : '');
  return result.success ? result.data : undefined;
}

function safeStr(raw: Record<string, unknown>, key: string): string {
  const v = raw[key];
  return typeof v === 'string' ? v : '';
}

export function parseEnv(
  raw: Record<string, unknown>,
  options: { isDev?: boolean } = {},
): CorenEnv {
  const isDev = options.isDev ?? raw['DEV'] === true;
  const strictResult = rawEnvSchema.safeParse({
    VITE_EVM_RPC_1: safeStr(raw, 'VITE_EVM_RPC_1'),
    VITE_EVM_RPC_8453: safeStr(raw, 'VITE_EVM_RPC_8453'),
    VITE_EVM_RPC_137: safeStr(raw, 'VITE_EVM_RPC_137'),
    VITE_EVM_RPC_4663: safeStr(raw, 'VITE_EVM_RPC_4663'),
    VITE_SOLANA_RPC: safeStr(raw, 'VITE_SOLANA_RPC'),
    VITE_COSMOS_RPC: safeStr(raw, 'VITE_COSMOS_RPC'),
    VITE_MARKETPLACE_CONTRACT_1: safeStr(raw, 'VITE_MARKETPLACE_CONTRACT_1'),
    VITE_MARKETPLACE_CONTRACT_8453: safeStr(raw, 'VITE_MARKETPLACE_CONTRACT_8453'),
    VITE_MARKETPLACE_CONTRACT_137: safeStr(raw, 'VITE_MARKETPLACE_CONTRACT_137'),
    VITE_MARKETPLACE_CONTRACT_4663: safeStr(raw, 'VITE_MARKETPLACE_CONTRACT_4663'),
    VITE_PUBLIC_ORIGIN: safeStr(raw, 'VITE_PUBLIC_ORIGIN') || undefined,
    VITE_FEE_RECIPIENT_EVM: safeStr(raw, 'VITE_FEE_RECIPIENT_EVM') || undefined,
    VITE_FEE_RECIPIENT_SOL: safeStr(raw, 'VITE_FEE_RECIPIENT_SOL') || undefined,
    VITE_FEE_RECIPIENT_COSMOS: safeStr(raw, 'VITE_FEE_RECIPIENT_COSMOS') || undefined,
    VITE_ENABLE_L2: safeStr(raw, 'VITE_ENABLE_L2') || 'false',
    VITE_TX_CAP_EVM_ETH: safeStr(raw, 'VITE_TX_CAP_EVM_ETH') || '0.05',
    VITE_TX_CAP_SOL: safeStr(raw, 'VITE_TX_CAP_SOL') || '2',
    VITE_TX_CAP_ATOM: safeStr(raw, 'VITE_TX_CAP_ATOM') || '20',
  });

  const explicitEvmRpc1 = strictResult.success
    ? strictResult.data.VITE_EVM_RPC_1
    : safeParseOptionalUrl(raw['VITE_EVM_RPC_1']);
  const evmRpc8453 = strictResult.success
    ? strictResult.data.VITE_EVM_RPC_8453
    : safeParseOptionalUrl(raw['VITE_EVM_RPC_8453']);
  const evmRpc137 = strictResult.success
    ? strictResult.data.VITE_EVM_RPC_137
    : safeParseOptionalUrl(raw['VITE_EVM_RPC_137']);
  const explicitEvmRpc4663 = strictResult.success
    ? strictResult.data.VITE_EVM_RPC_4663
    : safeParseOptionalUrl(raw['VITE_EVM_RPC_4663']);
  const explicitSolanaRpc = strictResult.success
    ? strictResult.data.VITE_SOLANA_RPC
    : safeParseOptionalUrl(raw['VITE_SOLANA_RPC']);
  const explicitCosmosRpc = strictResult.success
    ? strictResult.data.VITE_COSMOS_RPC
    : safeParseOptionalUrl(raw['VITE_COSMOS_RPC']);

  const evmRpc1 = explicitEvmRpc1 ?? PUBLIC_FALLBACK_RPCS.ethereum;
  const evmRpc4663 = explicitEvmRpc4663 ?? PUBLIC_FALLBACK_RPCS.robinhood;
  const solanaRpc = explicitSolanaRpc ?? PUBLIC_FALLBACK_RPCS.solana;
  const cosmosRpc = explicitCosmosRpc ?? PUBLIC_FALLBACK_RPCS.cosmos;

  const marketplaceContract1 = strictResult.success
    ? strictResult.data.VITE_MARKETPLACE_CONTRACT_1
    : safeParseOptionalAddress(raw['VITE_MARKETPLACE_CONTRACT_1']);
  const marketplaceContract8453 = strictResult.success
    ? strictResult.data.VITE_MARKETPLACE_CONTRACT_8453
    : safeParseOptionalAddress(raw['VITE_MARKETPLACE_CONTRACT_8453']);
  const marketplaceContract137 = strictResult.success
    ? strictResult.data.VITE_MARKETPLACE_CONTRACT_137
    : safeParseOptionalAddress(raw['VITE_MARKETPLACE_CONTRACT_137']);
  const marketplaceContract4663 = strictResult.success
    ? strictResult.data.VITE_MARKETPLACE_CONTRACT_4663
    : safeParseOptionalAddress(raw['VITE_MARKETPLACE_CONTRACT_4663']);

  const publicOrigin = safeStr(raw, 'VITE_PUBLIC_ORIGIN').trim() || undefined;
  const feeRecipientEvmOverride = safeStr(raw, 'VITE_FEE_RECIPIENT_EVM').trim() || undefined;
  const feeRecipientSolOverride = safeStr(raw, 'VITE_FEE_RECIPIENT_SOL').trim() || undefined;
  const feeRecipientCosmosOverride = safeStr(raw, 'VITE_FEE_RECIPIENT_COSMOS').trim() || undefined;

  const enableL2 = strictResult.success
    ? strictResult.data.VITE_ENABLE_L2
    : raw['VITE_ENABLE_L2'] === 'true';

  const txCapEvmEth = strictResult.success
    ? strictResult.data.VITE_TX_CAP_EVM_ETH
    : positiveNumberSchema(0.05).parse(safeStr(raw, 'VITE_TX_CAP_EVM_ETH') || undefined);
  const txCapSol = strictResult.success
    ? strictResult.data.VITE_TX_CAP_SOL
    : positiveNumberSchema(2).parse(safeStr(raw, 'VITE_TX_CAP_SOL') || undefined);
  const txCapAtom = strictResult.success
    ? strictResult.data.VITE_TX_CAP_ATOM
    : positiveNumberSchema(20).parse(safeStr(raw, 'VITE_TX_CAP_ATOM') || undefined);

  const solanaCheckoutEnabled = Boolean(explicitSolanaRpc) || isDev;

  return {
    evmRpc1,
    evmRpc8453,
    evmRpc137,
    evmRpc4663,
    solanaRpc,
    cosmosRpc,
    hasExplicitEvmRpc1: Boolean(explicitEvmRpc1),
    hasExplicitEvmRpc4663: Boolean(explicitEvmRpc4663),
    hasExplicitSolanaRpc: Boolean(explicitSolanaRpc),
    hasExplicitCosmosRpc: Boolean(explicitCosmosRpc),
    isDev,
    marketplaceContract1,
    marketplaceContract8453,
    marketplaceContract137,
    marketplaceContract4663,
    publicOrigin,
    feeRecipientEvmOverride,
    feeRecipientSolOverride,
    feeRecipientCosmosOverride,
    enableL2,
    checkoutEnabled: raw['VITE_CHECKOUT_ENABLED'] === 'true',
    txCapEvmEth,
    txCapSol,
    txCapAtom,
    availability: {
      evm: {
        enabled: Boolean(marketplaceContract1),
        reason: marketplaceContract1
          ? null
          : 'Marketplace contract isn’t deployed yet, so Buy and Rent are paused on Ethereum',
      },
      base: {
        enabled: Boolean(enableL2 && evmRpc8453 && marketplaceContract8453),
        reason: !enableL2
          ? 'Base Mainnet disabled (VITE_ENABLE_L2=false).'
          : !evmRpc8453
            ? 'RPC not configured'
            : !marketplaceContract8453
              ? 'Marketplace contract isn’t deployed yet, so Buy and Rent are paused on Base'
              : null,
      },
      polygon: {
        enabled: Boolean(enableL2 && evmRpc137 && marketplaceContract137),
        reason: !enableL2
          ? 'Polygon Mainnet disabled (VITE_ENABLE_L2=false).'
          : !evmRpc137
            ? 'RPC not configured'
            : !marketplaceContract137
              ? 'Marketplace contract isn’t deployed yet, so Buy and Rent are paused on Polygon'
              : null,
      },
      robinhood: {
        enabled: Boolean(enableL2 && evmRpc4663 && marketplaceContract4663),
        reason: !enableL2
          ? 'Robinhood Chain disabled (VITE_ENABLE_L2=false).'
          : !marketplaceContract4663
            ? 'Marketplace contract isn’t deployed yet, so Buy and Rent are paused on Robinhood Chain'
            : null,
      },
      solana: {
        enabled: solanaCheckoutEnabled,
        reason: solanaCheckoutEnabled
          ? null
          : 'Dedicated VITE_SOLANA_RPC is required for Solana checkout in production.',
      },
      cosmos: {
        enabled: true,
        reason: null,
      },
    },
  };
}

export const DEMO_REASON = 'Coren is a demo. Listings are sample data, so checkout is turned off.';

export const env: CorenEnv = parseEnv(import.meta.env, { isDev: import.meta.env.DEV });

export function getMarketplaceContractForChain(
  chain: ChainKey,
  cfg: CorenEnv = env,
): string | undefined {
  switch (chain) {
    case 'ethereum':
      return cfg.marketplaceContract1;
    case 'base':
      return cfg.marketplaceContract8453;
    case 'polygon':
      return cfg.marketplaceContract137;
    case 'robinhood':
      return cfg.marketplaceContract4663;
    case 'solana':
    case 'cosmos':
      return undefined;
  }
}

export function getEvmRpcForChain(chain: ChainKey, cfg: CorenEnv = env): string | undefined {
  switch (chain) {
    case 'ethereum':
      return cfg.evmRpc1;
    case 'base':
      return cfg.evmRpc8453;
    case 'polygon':
      return cfg.evmRpc137;
    case 'robinhood':
      return cfg.evmRpc4663;
    case 'solana':
    case 'cosmos':
      return undefined;
  }
}

export function getUsableEvmChains(cfg: CorenEnv = env): readonly ChainKey[] {
  const candidates: readonly ChainKey[] = ['robinhood', 'ethereum', 'base', 'polygon'];
  const active = candidates.filter((chain) => {
    if (chain !== 'ethereum' && !cfg.enableL2) return false;
    return Boolean(getMarketplaceContractForChain(chain, cfg) && getEvmRpcForChain(chain, cfg));
  });
  return active.length > 0 ? active : ['robinhood'];
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  const activeFallbacks: string[] = [];
  if (!env.hasExplicitEvmRpc1) activeFallbacks.push(`EVM -> ${env.evmRpc1}`);
  if (env.enableL2 && !env.hasExplicitEvmRpc4663) {
    activeFallbacks.push(`Robinhood -> ${env.evmRpc4663}`);
  }
  if (!env.hasExplicitSolanaRpc) activeFallbacks.push(`Solana -> ${env.solanaRpc}`);
  if (!env.hasExplicitCosmosRpc) activeFallbacks.push(`Cosmos -> ${env.cosmosRpc}`);
  if (activeFallbacks.length > 0) {
    // eslint-disable-next-line no-console
    console.info(`[Coren] Using public mainnet RPC fallback(s): ${activeFallbacks.join(', ')}`);
  }
}
