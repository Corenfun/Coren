import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Eyebrow } from '@/components/Eyebrow';
import { ExternalLinkIcon, XIcon } from '@/components/Icons';
import { LineReveal } from '@/components/LineReveal';
import { Pagination } from '@/components/Pagination';
import { ProceduralFibreArt } from '@/components/ProceduralFibreArt';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Select } from '@/components/Select';
import { Skeleton } from '@/components/Skeleton';
import { Slider } from '@/components/Slider';
import { Table, type TableColumn } from '@/components/Table';
import { Toggle } from '@/components/Toggle';
import { CHAINS, getExplorerAddressUrl, type ChainKey } from '@/config/chains';
import { getUsableEvmChains } from '@/config/env';
import { SITE } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  api,
  type Asset,
  type AssetFilterTag,
  type MarketSortKey,
  type PaginatedAssets,
} from '@/lib/data';
import { formatUsd, truncateAddress } from '@/lib/format';
import { FeePopover } from '@/wallet/FeePopover';
import { useWalletStore } from '@/wallet/store';

const ALL_TAGS: readonly AssetFilterTag[] = [
  'Credits',
  'Storage',
  'Compute',
  'Wind',
  'Solar',
  'Hydro',
  'Battery',
];

function PriceHistorySparkline({ points }: { points: readonly number[] }) {
  const w = 380;
  const h = 64;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1, max - min);
  const coords = points
    .map((v, i) => {
      const x = (i / Math.max(1, points.length - 1)) * w;
      const y = h - 6 - ((v - min) / span) * (h - 12);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${String(w)} ${String(h)}`} className="h-16 w-full" aria-hidden="true">
      <polyline
        points={coords}
        fill="none"
        stroke="#e7bd64"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Market() {
  useDocumentTitle(SITE.pages.market.title);
  const [searchParams, setSearchParams] = useSearchParams();
  const { openCheckout } = useWalletStore();

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [data, setData] = useState<PaginatedAssets | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);

  const selectedTags = useMemo(() => {
    const raw = searchParams.get('tags');
    if (!raw) return [] as AssetFilterTag[];
    return raw
      .split(',')
      .filter((t): t is AssetFilterTag => ALL_TAGS.includes(t as AssetFilterTag));
  }, [searchParams]);

  const chainFilter = (searchParams.get('chain') ?? 'all') as ChainKey | 'all';
  const minPriceUsd = Number(searchParams.get('minPrice') ?? '0') || 0;
  const maxPriceUsd = Number(searchParams.get('maxPrice') ?? '3000') || 3000;
  const minYield = Number(searchParams.get('minYield') ?? '0') || 0;
  const rentableOnly = searchParams.get('rentable') === '1';
  const sort = (searchParams.get('sort') ?? 'newest') as MarketSortKey;
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const assetParamId = searchParams.get('asset');

  const usableChains = useMemo(() => getUsableEvmChains(), []);
  const chainOptions = useMemo(
    () => [
      { value: 'all', label: 'All Usable Chains' },
      ...usableChains.map((k) => ({ value: k, label: CHAINS[k].name })),
    ],
    [usableChains],
  );

  const updateParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    setSearchParams(next, { replace: true });
  };

  const toggleTag = (tag: AssetFilterTag) => {
    const exists = selectedTags.includes(tag);
    const next = exists ? selectedTags.filter((t) => t !== tag) : [...selectedTags, tag];
    updateParam({ tags: next.length > 0 ? next.join(',') : null, page: '1' });
  };

  const clearFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const loadMarket = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listAssets({
        tags: selectedTags,
        chain: chainFilter,
        minPriceUsd,
        maxPriceUsd,
        minYield,
        rentableOnly,
        sort,
        page,
        pageSize: 12,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch market inventory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMarket();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTags, chainFilter, minPriceUsd, maxPriceUsd, minYield, rentableOnly, sort, page]);

  useEffect(() => {
    if (!assetParamId) return;
    void api
      .getAsset(assetParamId)
      .then((found) => {
        if (found) setSelectedAsset(found);
      })
      .catch(() => undefined);
  }, [assetParamId]);

  const handleBuy = (asset: Asset) => {
    const fee = api.estimateFees('buy', asset.priceNative, asset.chain, asset.nativeSymbol);
    openCheckout({
      action: 'buy',
      title: `Acquire ${asset.name}`,
      subtitle: `${String(asset.capacityValue)} ${asset.capacityUnit} · ${asset.facility}`,
      chain: asset.chain,
      amountNative: asset.priceNative,
      nativeSymbol: asset.nativeSymbol,
      recipientAddress: asset.sellerAddress,
      listingId: asset.listingId,
      fee,
    });
  };

  const handleRent = (asset: Asset) => {
    const fee = api.estimateFees('rent', asset.dailyRateNative, asset.chain, asset.nativeSymbol);
    openCheckout({
      action: 'rent',
      title: `Rent ${asset.name}`,
      subtitle: `24h allocation · ${asset.facility}`,
      chain: asset.chain,
      amountNative: asset.dailyRateNative,
      nativeSymbol: asset.nativeSymbol,
      recipientAddress: asset.sellerAddress,
      listingId: asset.listingId,
      durationHours: 24,
      fee,
    });
  };

  const columns: readonly TableColumn<Asset>[] = [
    {
      key: 'name',
      header: 'Asset',
      render: (a) => (
        <div>
          <p className="font-medium text-ink">{a.name}</p>
          <p className="text-[11px] text-ink-muted">
            {a.kind} · {a.source}
          </p>
        </div>
      ),
    },
    {
      key: 'capacity',
      header: 'Capacity',
      align: 'right',
      render: (a) => (
        <span className="type-mono">
          {a.capacityValue} {a.capacityUnit}
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      align: 'right',
      render: (a) => (
        <div className="text-right">
          <p className="type-mono text-ink">
            {a.priceNative} {a.nativeSymbol}
          </p>
          <p className="type-mono text-[11px] text-ink-faint">{formatUsd(a.priceUsd)}</p>
        </div>
      ),
    },
    {
      key: 'yield',
      header: 'Yield',
      align: 'right',
      render: (a) => <span className="type-mono text-status-ok">{a.apyPercent.toFixed(1)}%</span>,
    },
    {
      key: 'chain',
      header: 'Chain',
      render: (a) => <Chip tone="gold">{CHAINS[a.chain].shortName}</Chip>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) => (
        <div className="inline-flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              handleBuy(a);
            }}
            className="focus-ring rounded-sm bg-ink px-2.5 py-1 text-[11px] font-semibold uppercase text-ink-on-gold"
          >
            Buy
          </button>
          <button
            type="button"
            disabled={!a.rentable}
            onClick={() => {
              handleRent(a);
            }}
            className="focus-ring rounded-sm border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold uppercase text-ink disabled:opacity-40"
          >
            Rent
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedAsset(a);
            }}
            className="focus-ring text-[11px] text-gold hover:underline"
          >
            Details
          </button>
        </div>
      ),
    },
  ];

  const selectedFee = selectedAsset
    ? api.estimateFees(
        'buy',
        selectedAsset.priceNative,
        selectedAsset.chain,
        selectedAsset.nativeSymbol,
      )
    : null;

  return (
    <AppShell>
      <div className="space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
          <div>
            <Eyebrow>Mainnet Orderbook</Eyebrow>
            <LineReveal
              as="h1"
              lines={[SITE.pages.market.title]}
              goldWords={[SITE.pages.market.title]}
              className="type-h2-b mt-3"
            />
            <p className="type-body mt-2">{SITE.pages.market.description}</p>
          </div>
          <SegmentedControl
            ariaLabel="Market view mode"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'grid', label: 'Grid' },
              { value: 'table', label: 'Table' },
            ]}
          />
        </header>

        {/* Filter Bar */}
        <section aria-label="Market filters" className="surface-card space-y-5 rounded-lg p-5">
          <div className="flex flex-wrap items-center gap-2">
            {ALL_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    toggleTag(tag);
                  }}
                  aria-pressed={active}
                  className={`focus-ring rounded-pill border px-3 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                    active
                      ? 'border-gold bg-gold text-ink-on-gold'
                      : 'border-line bg-surface-2 text-ink-muted hover:border-line-strong hover:text-ink'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              label="Chain"
              value={chainFilter}
              onChange={(e) => {
                updateParam({ chain: e.target.value === 'all' ? null : e.target.value, page: '1' });
              }}
              options={chainOptions}
            />

            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-ink-muted">Price Range (USD)</span>
                <span className="type-mono text-ink">
                  ${minPriceUsd} – ${maxPriceUsd}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Slider
                  value={minPriceUsd}
                  min={0}
                  max={2500}
                  step={50}
                  onChange={(v) => {
                    updateParam({ minPrice: String(Math.min(v, maxPriceUsd)), page: '1' });
                  }}
                />
                <Slider
                  value={maxPriceUsd}
                  min={100}
                  max={3000}
                  step={50}
                  onChange={(v) => {
                    updateParam({ maxPrice: String(Math.max(v, minPriceUsd)), page: '1' });
                  }}
                />
              </div>
            </div>

            <Slider
              label="Minimum Yield"
              value={minYield}
              min={0}
              max={9}
              step={0.5}
              unit="% APY"
              onChange={(v) => {
                updateParam({ minYield: v > 0 ? String(v) : null, page: '1' });
              }}
            />

            <div className="flex flex-col justify-between gap-3">
              <Select
                label="Sort"
                value={sort}
                onChange={(e) => {
                  updateParam({ sort: e.target.value, page: '1' });
                }}
                options={[
                  { value: 'newest', label: 'Newest' },
                  { value: 'price', label: 'Price (Low to High)' },
                  { value: 'yield', label: 'Yield (Highest)' },
                  { value: 'capacity', label: 'Capacity (Largest)' },
                ]}
              />
              <Toggle
                checked={rentableOnly}
                onChange={(checked) => {
                  updateParam({ rentable: checked ? '1' : null, page: '1' });
                }}
                label="Rentable only"
              />
            </div>
          </div>
        </section>

        {/* Results */}
        {error ? (
          <div className="surface-card rounded-lg p-8 text-center">
            <p className="text-sm text-status-danger">{error}</p>
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() => {
                void loadMarket();
              }}
            >
              Retry
            </Button>
          </div>
        ) : loading || !data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <Skeleton key={idx} className="h-72 w-full" />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <div className="surface-card rounded-lg p-12 text-center">
            <p className="text-sm text-ink-muted">Nothing matches these filters.</p>
            <Button variant="secondary" className="mt-4" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        ) : viewMode === 'table' ? (
          <Table columns={columns} rows={data.items} rowKey={(a) => a.id} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((asset) => (
              <article
                key={asset.id}
                className="surface-card flex flex-col justify-between rounded-lg p-4 transition-[transform,border-color] duration-micro hover:-translate-y-[2px] hover:border-line-strong"
              >
                <div>
                  <ProceduralFibreArt assetId={asset.id} className="h-28 w-full" />
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <Chip tone="gold">{CHAINS[asset.chain].shortName}</Chip>
                    <span className="type-mono text-xs text-status-ok">
                      {asset.apyPercent.toFixed(1)}% APY
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-base font-medium tracking-tight text-ink">
                    {asset.name}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {asset.facility} · {asset.region}
                  </p>

                  <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
                    <div>
                      <dt className="text-ink-faint">Capacity</dt>
                      <dd className="type-mono mt-0.5 text-ink">
                        {asset.capacityValue} {asset.capacityUnit}
                      </dd>
                    </div>
                    <div className="text-right">
                      <dt className="text-ink-faint">Price</dt>
                      <dd className="type-mono mt-0.5 text-ink">
                        {asset.priceNative} {asset.nativeSymbol}{' '}
                        <span className="text-ink-faint">({formatUsd(asset.priceUsd)})</span>
                      </dd>
                    </div>
                  </dl>
                  <p className="type-mono mt-2 text-[11px] text-ink-faint">
                    Seller: {truncateAddress(asset.sellerAddress)}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-line pt-3">
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={() => {
                      handleBuy(asset);
                    }}
                  >
                    Buy
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={!asset.rentable}
                    onClick={() => {
                      handleRent(asset);
                    }}
                  >
                    Rent
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setSelectedAsset(asset);
                    }}
                  >
                    Details
                  </Button>
                  <FeePopover action="buy" chain={asset.chain} />
                </div>
              </article>
            ))}
          </div>
        )}

        {data && data.totalPages > 1 ? (
          <div className="flex justify-center pt-4">
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              onPageChange={(nextPage) => {
                updateParam({ page: String(nextPage) });
              }}
            />
          </div>
        ) : null}
      </div>

      {/* Right-Side Detail Drawer (480u) */}
      {selectedAsset ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedAsset.name}
          className="fixed inset-0 z-50 flex justify-end bg-[rgba(8,5,2,0.72)] backdrop-blur-[8px]"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close asset drawer backdrop"
            onClick={() => {
              setSelectedAsset(null);
            }}
            className="flex-1 cursor-default bg-transparent"
          />
          <aside
            className="surface-card flex h-full w-full flex-col justify-between overflow-y-auto border-l border-line-strong p-6"
            style={{ maxWidth: 'min(calc(480 * var(--u)), 100vw)' }}
          >
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
                <div>
                  <Chip tone="gold">{CHAINS[selectedAsset.chain].name}</Chip>
                  <h2 className="mt-2 text-xl font-medium tracking-tight text-ink">
                    {selectedAsset.name}
                  </h2>
                  <p className="text-xs text-ink-muted">{selectedAsset.facility}</p>
                </div>
                <button
                  type="button"
                  aria-label="Close asset details"
                  onClick={() => {
                    setSelectedAsset(null);
                  }}
                  className="focus-ring rounded-full p-1 text-ink-muted hover:text-ink"
                >
                  <XIcon size={18} />
                </button>
              </div>

              <ProceduralFibreArt assetId={selectedAsset.id} className="h-32 w-full" />

              <p className="text-xs leading-relaxed text-ink-muted">{selectedAsset.description}</p>

              {/* Specs */}
              <div className="rounded-md border border-line bg-surface-2 p-4">
                <h3 className="mb-2 text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  Specifications
                </h3>
                <dl className="divide-y divide-line text-xs">
                  {selectedAsset.specs.map((spec) => (
                    <div key={spec.label} className="flex justify-between py-2">
                      <dt className="text-ink-muted">{spec.label}</dt>
                      <dd className="type-mono text-ink">{spec.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Price History Sparkline */}
              <div className="rounded-md border border-line bg-surface-2 p-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="uppercase tracking-[0.14em] text-ink-muted">
                    Price History (USD)
                  </span>
                  <span className="type-mono text-ink">{formatUsd(selectedAsset.priceUsd)}</span>
                </div>
                <PriceHistorySparkline points={selectedAsset.priceHistory} />
              </div>

              {/* Fee Breakdown */}
              {selectedFee ? (
                <div className="rounded-md border border-line bg-surface-2 p-4 text-xs">
                  <h3 className="mb-2 text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                    Fee Breakdown
                  </h3>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-ink-muted">
                      <span>Platform fee ({(selectedFee.platformFeeBps / 100).toFixed(2)}%)</span>
                      <span className="type-mono text-ink">
                        {selectedFee.platformFeeNative} {selectedFee.nativeSymbol}
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>Network fee estimate</span>
                      <span className="type-mono text-ink">
                        {selectedFee.networkFeeEstimateNative} {selectedFee.nativeSymbol}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-line pt-2 font-medium text-ink">
                      <span>Total</span>
                      <span className="type-mono text-gold-hi">
                        {selectedFee.totalNative} {selectedFee.nativeSymbol}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Seller & Contract Links */}
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <a
                  href={getExplorerAddressUrl(selectedAsset.chain, selectedAsset.sellerAddress)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-gold hover:underline"
                >
                  Seller ({truncateAddress(selectedAsset.sellerAddress)})
                  <ExternalLinkIcon size={12} />
                </a>
                <a
                  href={getExplorerAddressUrl(selectedAsset.chain, selectedAsset.contractAddress)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-gold hover:underline"
                >
                  Contract
                  <ExternalLinkIcon size={12} />
                </a>
              </div>
            </div>

            <div className="mt-6 flex gap-3 border-t border-line pt-4">
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => {
                  handleBuy(selectedAsset);
                }}
              >
                Buy Asset
              </Button>
              <Button
                variant="secondary"
                disabled={!selectedAsset.rentable}
                onClick={() => {
                  handleRent(selectedAsset);
                }}
              >
                Rent
              </Button>
            </div>
          </aside>
        </div>
      ) : null}
    </AppShell>
  );
}
