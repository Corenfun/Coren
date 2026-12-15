export type ChainFamily = 'evm' | 'solana' | 'cosmos';

export type ChainKey = 'ethereum' | 'base' | 'polygon' | 'robinhood' | 'solana' | 'cosmos';

export interface ChainConfig {
  key: ChainKey;
  family: ChainFamily;
  id: number | string;
  name: string;
  shortName: string;
  nativeSymbol: string;
  decimals: number;
  explorerBaseUrl: string;
  explorerName: string;
  isL2: boolean;
  mainnetOnly: true;
}

export const CHAINS: Record<ChainKey, ChainConfig> = {
  ethereum: {
    key: 'ethereum',
    family: 'evm',
    id: 1,
    name: 'Ethereum Mainnet',
    shortName: 'Ethereum',
    nativeSymbol: 'ETH',
    decimals: 18,
    explorerBaseUrl: 'https://etherscan.io',
    explorerName: 'Etherscan',
    isL2: false,
    mainnetOnly: true,
  },
  base: {
    key: 'base',
    family: 'evm',
    id: 8453,
    name: 'Base Mainnet',
    shortName: 'Base',
    nativeSymbol: 'ETH',
    decimals: 18,
    explorerBaseUrl: 'https://basescan.org',
    explorerName: 'BaseScan',
    isL2: true,
    mainnetOnly: true,
  },
  polygon: {
    key: 'polygon',
    family: 'evm',
    id: 137,
    name: 'Polygon PoS Mainnet',
    shortName: 'Polygon',
    nativeSymbol: 'POL',
    decimals: 18,
    explorerBaseUrl: 'https://polygonscan.com',
    explorerName: 'PolygonScan',
    isL2: true,
    mainnetOnly: true,
  },
  robinhood: {
    key: 'robinhood',
    family: 'evm',
    id: 4663,
    name: 'Robinhood Chain',
    shortName: 'Robinhood',
    nativeSymbol: 'ETH',
    decimals: 18,
    explorerBaseUrl: 'https://robinhoodchain.blockscout.com',
    explorerName: 'Blockscout',
    isL2: true,
    mainnetOnly: true,
  },
  solana: {
    key: 'solana',
    family: 'solana',
    id: 'solana:mainnet-beta',
    name: 'Solana Mainnet-Beta',
    shortName: 'Solana',
    nativeSymbol: 'SOL',
    decimals: 9,
    explorerBaseUrl: 'https://solscan.io',
    explorerName: 'Solscan',
    isL2: false,
    mainnetOnly: true,
  },
  cosmos: {
    key: 'cosmos',
    family: 'cosmos',
    id: 'cosmoshub-4',
    name: 'Cosmos Hub Mainnet',
    shortName: 'Cosmos',
    nativeSymbol: 'ATOM',
    decimals: 6,
    explorerBaseUrl: 'https://www.mintscan.io/cosmos',
    explorerName: 'Mintscan',
    isL2: false,
    mainnetOnly: true,
  },
};

export function getExplorerTxUrl(chainKey: ChainKey, txHash: string): string {
  const chain = CHAINS[chainKey];
  if (chain.key === 'cosmos') {
    return `${chain.explorerBaseUrl}/tx/${txHash}`;
  }
  return `${chain.explorerBaseUrl}/tx/${txHash}`;
}

export function getExplorerAddressUrl(chainKey: ChainKey, address: string): string {
  const chain = CHAINS[chainKey];
  if (chain.key === 'cosmos') {
    return `${chain.explorerBaseUrl}/account/${address}`;
  }
  return `${chain.explorerBaseUrl}/address/${address}`;
}
