import { CHAINS, type ChainKey } from '@/config/chains';
import { getMarketplaceContractForChain, getUsableEvmChains } from '@/config/env';
import { getFeeBps } from '@/config/fees';
import { mulberry32 } from '@/lib/math';
import {
  calculateTradeBreakdownBigInt,
  estimateNetworkFeeNative,
  formatSmallestUnits,
  parseDecimalToSmallestUnits,
} from '@/wallet/fees';

export type AssetKind = 'Credits' | 'Storage' | 'Compute';
export type EnergySource = 'Wind' | 'Solar' | 'Hydro' | 'Battery';
export type AssetFilterTag = AssetKind | EnergySource;

export interface Asset {
  id: string;
  name: string;
  kind: AssetKind;
  source: EnergySource;
  facility: string;
  region: string;
  chain: ChainKey;
  capacityValue: number;
  capacityUnit: 'MWh' | 'MW' | 'kWh' | 'CU';
  priceNative: number;
  nativeSymbol: 'ETH' | 'SOL' | 'ATOM';
  priceUsd: number;
  apyPercent: number;
  rentable: boolean;
  dailyRateNative: number;
  listingId?: string;
  onchainPriceNative?: number;
  sellerAddress: string;
  contractAddress: string;
  createdAtIso: string;
  description: string;
  priceHistory: readonly number[];
  specs: readonly { label: string; value: string }[];
}

export interface Listing {
  id: string;
  listingId?: string;
  assetId: string;
  assetName: string;
  kind: AssetKind;
  chain: ChainKey;
  quantity: number;
  unit: string;
  priceNative: number;
  nativeSymbol: 'ETH' | 'SOL' | 'ATOM';
  durationDays: number;
  rentable: boolean;
  dailyRateNative?: number;
  status: 'Active' | 'Filled' | 'Expired';
  createdAtIso: string;
}

export interface Rental {
  id: string;
  listingId?: string;
  assetId: string;
  assetName: string;
  chain: ChainKey;
  ratePerHourNative: number;
  nativeSymbol: 'ETH' | 'SOL' | 'ATOM';
  startedAtMs: number;
  endsAtMs: number;
  status: 'Active' | 'Completed';
}

export interface Tx {
  id: string;
  hash: string;
  action: 'Buy' | 'Sell' | 'Rent' | 'Extend' | 'Payout';
  assetName: string;
  chain: ChainKey;
  amountNative: number;
  nativeSymbol: 'ETH' | 'SOL' | 'ATOM';
  amountUsd: number;
  status: 'Confirmed' | 'Pending' | 'Failed';
  timestampIso: string;
}

export interface Fee {
  platformFeeBps: number;
  platformFeeNative: number;
  networkFeeEstimateNative: number;
  totalNative: number;
  nativeSymbol: 'ETH' | 'SOL' | 'ATOM';
}

export interface KpiMetric {
  id: string;
  label: string;
  value: string;
  chip?: string;
  delta: string;
  deltaPositive: boolean;
  sparkline: readonly number[];
}

export interface OutputBarDatum {
  label: string;
  valuePct: number;
  mwh: number;
}

export interface NewsItem {
  id: string;
  title: string;
  excerpt: string;
  relativeTime: string;
  source: string;
}

export interface DashboardSummary {
  kpis: readonly KpiMetric[];
  upcomingPayoutUsd: number;
  payoutHint: string;
  outputSeries: Record<
    'Week' | 'Month' | 'Year',
    { bars: readonly OutputBarDatum[]; axisLabels: readonly string[] }
  >;
  news: readonly NewsItem[];
  featuredOpportunities: readonly Asset[];
}

export type MarketSortKey = 'newest' | 'price' | 'yield' | 'capacity';

export interface MarketQuery {
  tags?: readonly AssetFilterTag[];
  chain?: ChainKey | 'all';
  minPriceUsd?: number;
  maxPriceUsd?: number;
  minYield?: number;
  rentableOnly?: boolean;
  sort?: MarketSortKey;
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface PaginatedAssets {
  items: readonly Asset[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const DEMO_SELLER_ADDRESS = '0xf7674b8997D45E483400A0c725d6FF75CCaA45Ca';
const ROBINHOOD_CONTRACT_FALLBACK = '0xa6795D7e8C82fc0e132696f32F9C33fc249B83a8';

function getDemoContractAddress(): string {
  return getMarketplaceContractForChain('robinhood') ?? ROBINHOOD_CONTRACT_FALLBACK;
}

const FEATURED_SEED: readonly Asset[] = [
  {
    id: 'crn-wind-01',
    name: 'Wind Park',
    kind: 'Credits',
    source: 'Wind',
    facility: 'North Sea Array IV',
    region: 'DK-West',
    chain: 'robinhood',
    capacityValue: 12.5,
    capacityUnit: 'MW',
    priceNative: 0.0001,
    onchainPriceNative: 0.0001,
    listingId: '2',
    nativeSymbol: 'ETH',
    priceUsd: 0.15,
    apyPercent: 6.4,
    rentable: true,
    dailyRateNative: 0.000024,
    sellerAddress: DEMO_SELLER_ADDRESS,
    contractAddress: getDemoContractAddress(),
    createdAtIso: '2026-12-10T09:15:00Z',
    description:
      'Metered offshore wind generation lot bundled with hourly renewable attribute certificates and settlement escrow.',
    priceHistory: [2480, 2510, 2495, 2550, 2590, 2615, 2640],
    specs: [
      { label: 'Registry', value: 'I-REC · DK-W4' },
      { label: 'Vintage', value: '2026 Q4' },
      { label: 'Telemetry', value: '15-min SCADA oracle' },
      { label: 'Settlement', value: 'Robinhood Chain' },
    ],
  },
  {
    id: 'crn-solar-02',
    name: 'Solar Park',
    kind: 'Credits',
    source: 'Solar',
    facility: 'Atacama High Array',
    region: 'CL-North',
    chain: 'robinhood',
    capacityValue: 24.0,
    capacityUnit: 'MW',
    priceNative: 0.0002,
    onchainPriceNative: 0.0002,
    listingId: '3',
    nativeSymbol: 'ETH',
    priceUsd: 0.3,
    apyPercent: 6.4,
    rentable: true,
    dailyRateNative: 0.000024,
    sellerAddress: DEMO_SELLER_ADDRESS,
    contractAddress: getDemoContractAddress(),
    createdAtIso: '2026-12-09T14:40:00Z',
    description:
      'High-irradiance utility photovoltaic capacity tranche with automated intraday credit minting.',
    priceHistory: [268, 272, 275, 280, 284, 287, 290],
    specs: [
      { label: 'Registry', value: 'CEN · CL-09' },
      { label: 'Vintage', value: '2026 Q4' },
      { label: 'Telemetry', value: 'Pyranometer + inverter feed' },
      { label: 'Settlement', value: 'Robinhood Chain' },
    ],
  },
  {
    id: 'crn-hydro-03',
    name: 'Hydro Unit',
    kind: 'Compute',
    source: 'Hydro',
    facility: 'Fjord Run-of-River B2',
    region: 'NO-2',
    chain: 'robinhood',
    capacityValue: 18.0,
    capacityUnit: 'MW',
    priceNative: 0.0003,
    onchainPriceNative: 0.0003,
    listingId: '4',
    nativeSymbol: 'ETH',
    priceUsd: 0.45,
    apyPercent: 6.4,
    rentable: true,
    dailyRateNative: 0.000048,
    sellerAddress: DEMO_SELLER_ADDRESS,
    contractAddress: getDemoContractAddress(),
    createdAtIso: '2026-12-08T11:10:00Z',
    description:
      'Baseload hydro-backed compute budget allocation where realized tariff yield funds deterministic agent execution.',
    priceHistory: [124, 128, 126, 131, 134, 136, 138],
    specs: [
      { label: 'Registry', value: 'GO · NO-2' },
      { label: 'Vintage', value: '2026 Q4' },
      { label: 'Allocation', value: 'Baseload 24/7' },
      { label: 'Settlement', value: 'Robinhood Chain' },
    ],
  },
  {
    id: 'crn-battery-04',
    name: 'Battery Hub',
    kind: 'Storage',
    source: 'Battery',
    facility: 'ERCOT West BESS-09',
    region: 'US-TX',
    chain: 'robinhood',
    capacityValue: 40.0,
    capacityUnit: 'MWh',
    priceNative: 0.0004,
    onchainPriceNative: 0.0004,
    listingId: '5',
    nativeSymbol: 'ETH',
    priceUsd: 0.6,
    apyPercent: 6.4,
    rentable: true,
    dailyRateNative: 0.000048,
    sellerAddress: DEMO_SELLER_ADDRESS,
    contractAddress: getDemoContractAddress(),
    createdAtIso: '2026-12-11T08:05:00Z',
    description:
      'Grid-scale LFP battery dispatch capacity window eligible for peak-shaving arbitrage and compute reserve.',
    priceHistory: [122, 125, 129, 131, 133, 132, 135],
    specs: [
      { label: 'Chemistry', value: 'LFP · 4h duration' },
      { label: 'Round-trip eff.', value: '89.4%' },
      { label: 'Dispatch window', value: 'Hourly blocks' },
      { label: 'Settlement', value: 'Robinhood Chain' },
    ],
  },
];

const EXTRA_CATALOG: readonly Asset[] = (() => {
  const rng = mulberry32(0x434f524e);
  const sources: readonly EnergySource[] = ['Wind', 'Solar', 'Hydro', 'Battery'];
  const kinds: readonly AssetKind[] = ['Credits', 'Storage', 'Compute'];
  const facilities = [
    'Dogger Bank Tranche',
    'Mojave Dispatch Cell',
    'Valais Alpine Weir',
    'Vattenfall Grid Node',
    'Sonora Mesa Block',
    'Humber Offshore Bay',
    'Alentejo Solar Reserve',
    'Shetland Tidal Array',
    'Aarau Hydro Turbine',
    'Kern County BESS',
    'Gotland Wind Sector',
    'Iberia Storage Ring',
    'Oslo Basin Unit',
    'Rheinland Battery Vault',
  ];
  const regions = ['EU-North', 'US-CAISO', 'CH-Alpine', 'UK-Grid', 'ES-South', 'NO-East'];

  return facilities.map((facility, idx) => {
    const isDoggerBank = facility === 'Dogger Bank Tranche';
    const source = sources[idx % sources.length] ?? 'Wind';
    const kind = source === 'Battery' ? 'Storage' : (kinds[idx % kinds.length] ?? 'Credits');
    const chain: ChainKey = 'robinhood';
    // Dogger Bank Tranche is already live onchain as listingId #1; remaining catalog uses #6..#18
    const listingNum = isDoggerBank ? 1 : idx + 5;

    // Exact deterministic ETH pricing under 0.05 ETH cap, matching CreateListings.s.sol
    const priceNative = isDoggerBank ? 0.0001 : Number((((idx % 9) + 2) * 0.0002).toFixed(4));
    const hourlyRateNative = isDoggerBank ? 0 : Number((((idx % 3) + 1) * 0.000001).toFixed(6));
    const dailyRateNative = Number((hourlyRateNative * 24).toFixed(6));
    const rentable = isDoggerBank ? false : idx % 4 !== 3;

    const priceUsd = Number((priceNative * 1500).toFixed(2));
    const capacityValue = Number((8 + rng() * 44).toFixed(1));
    const apyPercent = Number((4.6 + rng() * 4.4).toFixed(1));
    const history = Array.from({ length: 7 }, (_, hi) =>
      Math.round(Math.max(1, priceUsd * 100) * (0.92 + (hi / 6) * 0.08 + (rng() - 0.5) * 0.03)),
    );

    return {
      id: `crn-asset-${String(idx + 5).padStart(2, '0')}`,
      name: facility,
      kind,
      source,
      facility,
      region: regions[idx % regions.length] ?? 'EU-North',
      chain,
      capacityValue,
      capacityUnit: kind === 'Compute' ? 'CU' : kind === 'Storage' ? 'MWh' : 'MW',
      priceNative,
      onchainPriceNative: priceNative,
      listingId: String(listingNum),
      nativeSymbol: 'ETH',
      priceUsd,
      apyPercent,
      rentable,
      dailyRateNative,
      sellerAddress: DEMO_SELLER_ADDRESS,
      contractAddress: getDemoContractAddress(),
      createdAtIso: `2026-12-${String(Math.max(1, 11 - Math.floor(idx / 2))).padStart(2, '0')}T10:00:00Z`,
      description: `Verified ${source.toLowerCase()} ${kind.toLowerCase()} allocation metered at ${facility} with on-chain settlement guarantees.`,
      priceHistory: history,
      specs: [
        { label: 'Source', value: source },
        { label: 'Region', value: regions[idx % regions.length] ?? 'EU-North' },
        { label: 'Verification', value: 'Signed meter proof' },
        { label: 'Settlement', value: 'Robinhood Chain' },
      ],
    } satisfies Asset;
  });
})();

const ALL_ASSETS: readonly Asset[] = [...FEATURED_SEED, ...EXTRA_CATALOG];

const INITIAL_LISTINGS: readonly Listing[] = [
  {
    id: 'lst-101',
    listingId: '2',
    assetId: 'crn-wind-01',
    assetName: 'Wind Park · North Sea Array IV',
    kind: 'Credits',
    chain: 'robinhood',
    quantity: 12.5,
    unit: 'MW',
    priceNative: 0.0001,
    nativeSymbol: 'ETH',
    durationDays: 30,
    rentable: true,
    dailyRateNative: 0.000024,
    status: 'Active',
    createdAtIso: '2026-12-09T12:00:00Z',
  },
  {
    id: 'lst-102',
    listingId: '5',
    assetId: 'crn-battery-04',
    assetName: 'Battery Hub · ERCOT West BESS-09',
    kind: 'Storage',
    chain: 'robinhood',
    quantity: 40,
    unit: 'MWh',
    priceNative: 0.0004,
    nativeSymbol: 'ETH',
    durationDays: 14,
    rentable: true,
    dailyRateNative: 0.000048,
    status: 'Active',
    createdAtIso: '2026-12-11T08:30:00Z',
  },
];

const NOW_REF_MS = Date.now();

const INITIAL_RENTALS: readonly Rental[] = [
  {
    id: 'rnt-201',
    listingId: '5',
    assetId: 'crn-battery-04',
    assetName: 'Battery Hub · ERCOT West BESS-09',
    chain: 'robinhood',
    ratePerHourNative: 0.000002,
    nativeSymbol: 'ETH',
    startedAtMs: NOW_REF_MS - 3600_000 * 6,
    endsAtMs: NOW_REF_MS + 3600_000 * 42 + 185_000,
    status: 'Active',
  },
  {
    id: 'rnt-202',
    listingId: '2',
    assetId: 'crn-wind-01',
    assetName: 'Wind Park · North Sea Array IV',
    chain: 'robinhood',
    ratePerHourNative: 0.000001,
    nativeSymbol: 'ETH',
    startedAtMs: NOW_REF_MS - 3600_000 * 14,
    endsAtMs: NOW_REF_MS + 3600_000 * 11 + 42_000,
    status: 'Active',
  },
];

const INITIAL_TXS: readonly Tx[] = [
  {
    id: 'tx-301',
    hash: '0x9a4f1b28c0e77d3f12008a41e5c2b7f8901234567890abcdef1234567890abcd',
    action: 'Buy',
    assetName: 'Battery Hub · ERCOT West BESS-09',
    chain: 'robinhood',
    amountNative: 0.0004,
    nativeSymbol: 'ETH',
    amountUsd: 0.6,
    status: 'Confirmed',
    timestampIso: '2026-12-11T08:12:00Z',
  },
  {
    id: 'tx-302',
    hash: '0x5c8b21a9e013f47281c6d0a3419f7b5891e2a3c4d5b6f708192a3b4c5d6e7f80',
    action: 'Rent',
    assetName: 'Solar Park · Atacama High Array',
    chain: 'robinhood',
    amountNative: 0.000024,
    nativeSymbol: 'ETH',
    amountUsd: 0.04,
    status: 'Confirmed',
    timestampIso: '2026-12-10T16:45:00Z',
  },
  {
    id: 'tx-303',
    hash: '0x9f8e7d6c5b4a3210fedcba9876543210abcdef0123456789abcdef0123456789',
    action: 'Payout',
    assetName: 'Hydro Unit · Fjord Run-of-River B2',
    chain: 'robinhood',
    amountNative: 0.0003,
    nativeSymbol: 'ETH',
    amountUsd: 0.45,
    status: 'Confirmed',
    timestampIso: '2026-12-08T19:20:00Z',
  },
];

const DASHBOARD_SUMMARY: DashboardSummary = {
  kpis: [
    {
      id: 'output',
      label: 'Total Output',
      value: '19,270 MWh',
      chip: '97%',
      delta: '+4.2%',
      deltaPositive: true,
      sparkline: [14, 18, 16, 21, 24, 22, 27, 29],
    },
    {
      id: 'stored',
      label: 'Stored',
      value: '284 MWh',
      delta: '+2.8%',
      deltaPositive: true,
      sparkline: [18, 17, 19, 20, 22, 21, 24, 25],
    },
    {
      id: 'peak',
      label: 'Peak Load',
      value: '1,140 MW',
      delta: '-1.1%',
      deltaPositive: false,
      sparkline: [26, 25, 24, 25, 22, 21, 20, 19],
    },
    {
      id: 'credits',
      label: 'Credits',
      value: '12.45K',
      chip: 'Operations',
      delta: '+6.1%',
      deltaPositive: true,
      sparkline: [12, 14, 15, 17, 19, 21, 24, 28],
    },
  ],
  upcomingPayoutUsd: 5343.0,
  payoutHint: 'Releases in 3 days',
  outputSeries: {
    Week: {
      bars: [
        { label: 'Apr 12', valuePct: 86, mwh: 4820 },
        { label: 'Apr 13', valuePct: 58, mwh: 3250 },
        { label: 'Apr 14', valuePct: 36, mwh: 2010 },
        { label: 'Apr 15', valuePct: 24, mwh: 1340 },
        { label: 'Apr 16', valuePct: 14, mwh: 785 },
      ],
      axisLabels: ['Apr 12', 'Apr 13', 'Apr 14', 'Apr 15', 'Apr 16', 'Apr 17'],
    },
    Month: {
      bars: [
        { label: 'W1', valuePct: 78, mwh: 14200 },
        { label: 'W2', valuePct: 64, mwh: 11650 },
        { label: 'W3', valuePct: 51, mwh: 9280 },
        { label: 'W4', valuePct: 38, mwh: 6910 },
        { label: 'W5', valuePct: 22, mwh: 4000 },
      ],
      axisLabels: ['Mar 18', 'Mar 25', 'Apr 1', 'Apr 8', 'Apr 15', 'Apr 22'],
    },
    Year: {
      bars: [
        { label: 'Q1', valuePct: 91, mwh: 52100 },
        { label: 'Q2', valuePct: 74, mwh: 42360 },
        { label: 'Q3', valuePct: 62, mwh: 35490 },
        { label: 'Q4', valuePct: 45, mwh: 25760 },
        { label: 'YTD', valuePct: 29, mwh: 16600 },
      ],
      axisLabels: ['2025 Q1', 'Q2', 'Q3', 'Q4', '2026 Q1', 'Q2'],
    },
  },
  news: [
    {
      id: 'news-1',
      title: 'Storage tariffs update for Q2',
      excerpt:
        'ISO settlement windows tighten to 15-minute intervals across West BESS hubs, lowering imbalance slippage for leased capacity.',
      relativeTime: '2h ago',
      source: 'Grid Desk',
    },
    {
      id: 'news-2',
      title: 'Wind capacity auction opens next week',
      excerpt:
        'North Sea offshore tranche IV allocates 48 MW of metered generation attributes with direct mainnet registry attestation.',
      relativeTime: '6h ago',
      source: 'Registry Wire',
    },
  ],
  featuredOpportunities: FEATURED_SEED,
};

let runtimeLatencyRange: readonly [number, number] = [0, 0];
let runtimeErrorRate = 0;

/**
 * Allows deterministic unit testing without simulated waits or random errors.
 */
export function configureMockApiForTest(options: {
  latencyRangeMs?: readonly [number, number];
  errorRate?: number;
}): void {
  if (options.latencyRangeMs) {
    runtimeLatencyRange = options.latencyRangeMs;
  }
  if (options.errorRate !== undefined) {
    runtimeErrorRate = options.errorRate;
  }
}

async function simulateNetwork(): Promise<void> {
  const [minMs, maxMs] = runtimeLatencyRange;
  const delay = minMs + Math.random() * Math.max(0, maxMs - minMs);
  if (delay > 0) {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, delay);
    });
  }
  if (runtimeErrorRate > 0 && Math.random() < runtimeErrorRate) {
    throw new Error('Telemetry provider temporarily busy. Retry request.');
  }
}

/**
 * Single typed API boundary; swapping mock fixtures to live indexer/contract reads touches only this module.
 */
export const api = {
  async getDashboardSummary(): Promise<DashboardSummary> {
    await simulateNetwork();
    return DASHBOARD_SUMMARY;
  },

  async listAssets(query: MarketQuery = {}): Promise<PaginatedAssets> {
    await simulateNetwork();

    const usableChains = new Set<ChainKey>(getUsableEvmChains());
    const tags = query.tags ?? [];
    const chain = query.chain ?? 'all';
    const minPriceUsd = query.minPriceUsd ?? 0;
    const maxPriceUsd = query.maxPriceUsd ?? Number.POSITIVE_INFINITY;
    const minYield = query.minYield ?? 0;
    const rentableOnly = query.rentableOnly ?? false;
    const search = (query.search ?? '').trim().toLowerCase();
    const sort = query.sort ?? 'newest';
    const pageSize = query.pageSize ?? 12;
    const requestedPage = Math.max(1, query.page ?? 1);

    const filtered = ALL_ASSETS.filter((asset) => {
      if (!usableChains.has(asset.chain)) return false;
      if (tags.length > 0 && !tags.includes(asset.kind) && !tags.includes(asset.source)) {
        return false;
      }
      if (chain !== 'all' && asset.chain !== chain) {
        return false;
      }
      if (asset.priceUsd < minPriceUsd || asset.priceUsd > maxPriceUsd) {
        return false;
      }
      if (asset.apyPercent < minYield) {
        return false;
      }
      if (rentableOnly && !asset.rentable) {
        return false;
      }
      if (
        search &&
        !asset.name.toLowerCase().includes(search) &&
        !asset.facility.toLowerCase().includes(search) &&
        !asset.sellerAddress.toLowerCase().includes(search)
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      switch (sort) {
        case 'price':
          return a.priceUsd - b.priceUsd;
        case 'yield':
          return b.apyPercent - a.apyPercent;
        case 'capacity':
          return b.capacityValue - a.capacityValue;
        case 'newest':
        default:
          return b.createdAtIso.localeCompare(a.createdAtIso);
      }
    });

    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const start = (page - 1) * pageSize;

    return {
      items: sorted.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  },

  async getAsset(id: string): Promise<Asset | null> {
    await simulateNetwork();
    return ALL_ASSETS.find((a) => a.id === id) ?? null;
  },

  async listListings(): Promise<readonly Listing[]> {
    await simulateNetwork();
    return INITIAL_LISTINGS;
  },

  async listRentals(): Promise<readonly Rental[]> {
    await simulateNetwork();
    return INITIAL_RENTALS;
  },

  async listTransactions(): Promise<readonly Tx[]> {
    await simulateNetwork();
    return INITIAL_TXS;
  },

  estimateFees(
    action: 'buy' | 'sell' | 'rent',
    subtotalNative: number,
    chain: ChainKey,
    nativeSymbol: 'ETH' | 'SOL' | 'ATOM',
  ): Fee {
    const decimals = CHAINS[chain].decimals;
    const subtotalStr = Math.max(0, subtotalNative).toFixed(decimals);
    const amountSmallest = parseDecimalToSmallestUnits(subtotalStr, decimals);
    const breakdown = calculateTradeBreakdownBigInt(action, amountSmallest, chain);

    const platformFeeBps = getFeeBps(action);
    const platformFeeNative = Number(formatSmallestUnits(breakdown.feeSmallest, decimals, 8));
    const networkFeeEstimateNative = estimateNetworkFeeNative(chain);
    const totalBuyerNative = Number(formatSmallestUnits(breakdown.buyerPaysSmallest, decimals, 8));
    return {
      platformFeeBps,
      platformFeeNative,
      networkFeeEstimateNative,
      totalNative: Number((totalBuyerNative + networkFeeEstimateNative).toFixed(8)),
      nativeSymbol,
    };
  },
};
