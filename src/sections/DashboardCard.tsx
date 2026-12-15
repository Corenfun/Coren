import { forwardRef, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { CountUp } from '@/components/CountUp';
import {
  ArrowRightIcon,
  BatteryIcon,
  BoltIcon,
  DashboardIcon,
  ListingsIcon,
  MarketIcon,
  RentalsIcon,
  SettingsIcon,
  SunIcon,
  WalletIcon,
  WaterDropIcon,
  WindIcon,
} from '@/components/Icons';
import { Popover } from '@/components/Popover';
import { Scramble } from '@/components/Scramble';
import { Skeleton } from '@/components/Skeleton';
import { Tooltip } from '@/components/Tooltip';
import { CHAINS } from '@/config/chains';
import { api, type Asset, type DashboardSummary, type EnergySource } from '@/lib/data';
import { formatUsd, truncateAddress } from '@/lib/format';
import { OutputChart3D } from '@/sections/OutputChart3D';
import { FeePopover } from '@/wallet/FeePopover';
import { useWalletStore } from '@/wallet/store';

export interface DashboardCardProps {
  className?: string;
  style?: CSSProperties;
  revealed?: boolean;
}

const SOURCE_ICON: Record<EnergySource, typeof WindIcon> = {
  Wind: WindIcon,
  Solar: SunIcon,
  Hydro: WaterDropIcon,
  Battery: BatteryIcon,
};

function SparklineSvg({ points, id }: { points: readonly number[]; id: string }) {
  const w = 64;
  const h = 22;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1, max - min);

  const coords = points.map((v, idx) => {
    const x = (idx / Math.max(1, points.length - 1)) * w;
    const y = h - 2 - ((v - min) / span) * (h - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePoints = coords.join(' ');
  const areaPoints = `0,${String(h)} ${linePoints} ${String(w)},${String(h)}`;

  return (
    <svg
      viewBox={`0 0 ${String(w)} ${String(h)}`}
      className="h-[22px] w-[64px] shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spk-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e7bd64" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#e7bd64" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#spk-${id})`} />
      <polyline
        points={linePoints}
        fill="none"
        stroke="#e7bd64"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const DashboardCard = forwardRef<HTMLElement, DashboardCardProps>(function DashboardCard(
  { className = '', style, revealed = true },
  ref,
) {
  const navigate = useNavigate();
  const { session, openConnectModal, openCheckout, pushToast } = useWalletStore();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSidebar, setActiveSidebar] = useState('Dashboard');

  const fetchSummary = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getDashboardSummary();
      setSummary(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load workspace metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSummary();
  }, []);

  const filteredOpportunities = useMemo(() => {
    if (!summary) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return summary.featuredOpportunities;
    return summary.featuredOpportunities.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.facility.toLowerCase().includes(q) ||
        a.source.toLowerCase().includes(q),
    );
  }, [summary, searchQuery]);

  const handleBuyAsset = (asset: Asset) => {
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

  const handleRentAsset = (asset: Asset) => {
    const rate = asset.dailyRateNative;
    const fee = api.estimateFees('rent', rate, asset.chain, asset.nativeSymbol);
    openCheckout({
      action: 'rent',
      title: `Rent ${asset.name}`,
      subtitle: `24h dispatch window · ${asset.facility}`,
      chain: asset.chain,
      amountNative: rate,
      nativeSymbol: asset.nativeSymbol,
      recipientAddress: asset.sellerAddress,
      listingId: asset.listingId,
      durationHours: 24,
      fee,
    });
  };

  const handleRequestPayout = () => {
    if (!session || !summary) return;
    const symbol =
      session.chainKey === 'solana' ? 'SOL' : session.chainKey === 'cosmos' ? 'ATOM' : 'ETH';
    const fee = api.estimateFees('buy', 0.01, session.chainKey, symbol);
    openCheckout({
      action: 'payout',
      title: 'Request Realized Payout',
      subtitle: `${formatUsd(summary.upcomingPayoutUsd)} equivalent yield sweep`,
      chain: session.chainKey,
      amountNative: 0.01,
      nativeSymbol: symbol,
      fee,
    });
  };

  const sidebarItems = [
    {
      label: 'Dashboard',
      Icon: DashboardIcon,
      onClick: () => {
        setActiveSidebar('Dashboard');
      },
    },
    {
      label: 'Market',
      Icon: MarketIcon,
      onClick: () => {
        void navigate('/market');
      },
    },
    {
      label: 'My Listings',
      Icon: ListingsIcon,
      onClick: () => {
        void navigate('/sell');
      },
    },
    {
      label: 'Rentals',
      Icon: RentalsIcon,
      onClick: () => {
        void navigate('/rent');
      },
    },
    {
      label: 'Wallet',
      Icon: WalletIcon,
      onClick: () => {
        void navigate('/portfolio');
      },
    },
    {
      label: 'Settings',
      Icon: SettingsIcon,
      onClick: () => {
        pushToast('Mainnet spend caps are locked in environment config.', 'info');
      },
    },
  ] as const;

  return (
    <section
      ref={ref}
      aria-label="Workspace Telemetry"
      style={{
        borderRadius: '16px',
        boxShadow: 'inset 0 1px 0 rgba(247, 230, 196, 0.06), 0 40px 100px rgba(0, 0, 0, 0.55)',
        ...style,
      }}
      className={`mx-auto w-[calc(100vw-32px)] border border-line bg-[#151210] p-4 min-[600px]:w-[min(calc(720*var(--u)),calc(100vw-44px))] min-[821px]:[@media(min-aspect-ratio:1/1)]:w-[min(calc(1262*var(--u)),calc(100vw-44px))] min-[821px]:[@media(min-aspect-ratio:1/1)]:p-[calc(22*var(--u))] ${className}`}
    >
      <div className="grid gap-5 min-[821px]:[@media(min-aspect-ratio:1/1)]:grid-cols-[calc(210*var(--u))_1fr]">
        {/* Sidebar (hidden on portrait <600px) */}
        <aside className="hidden flex-col justify-between border-r border-line pr-4 min-[600px]:flex">
          <nav aria-label="Workspace sidebar" className="space-y-1">
            {sidebarItems.map(({ label, Icon, onClick }) => {
              const active = activeSidebar === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={onClick}
                  className={`focus-ring flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    active
                      ? 'metal text-ink-on-gold'
                      : 'text-ink-muted hover:bg-surface-2 hover:text-ink'
                  }`}
                  style={active ? { background: 'var(--gold-grad)' } : undefined}
                >
                  <Icon size={20} className="shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Network Status */}
          <div className="mt-6 rounded-md border border-line bg-surface-2 p-3 text-[11px]">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  session ? 'animate-pulse bg-status-ok' : 'bg-ink-faint'
                }`}
              />
              <span className="type-mono text-ink-muted">
                {session
                  ? `${CHAINS[session.chainKey].name}${
                      session.blockNumber ? ` · block ${session.blockNumber.toLocaleString()}` : ''
                    }`
                  : 'Not connected'}
              </span>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="min-w-0 space-y-4">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-medium tracking-tight text-ink">Dashboard</h2>

            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                }}
                placeholder="Search assets, listings, hashes"
                aria-label="Search assets, listings, hashes"
                className="focus-ring h-9 w-52 rounded-md border border-line bg-surface-2 px-3 text-xs text-ink placeholder:text-ink-faint focus:border-gold sm:w-64"
              />

              <Popover
                align="right"
                label="Telemetry feed"
                trigger={
                  <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-2 text-ink hover:border-line-strong">
                    <BoltIcon size={16} />
                    <span
                      aria-hidden="true"
                      className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-gold"
                    />
                  </span>
                }
              >
                <p className="text-xs font-medium text-ink">Telemetry Feed</p>
                <p className="mt-1 text-xs text-ink-muted">
                  All mainnet settlement guards active. No pending signature requests.
                </p>
              </Popover>

              <button
                type="button"
                onClick={openConnectModal}
                className="focus-ring inline-flex h-9 items-center gap-2 rounded-pill border border-line-strong bg-surface-2 px-3.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-ink hover:border-gold"
              >
                {session ? (
                  <>
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-status-ok" />
                    <span className="type-mono">{truncateAddress(session.address)}</span>
                  </>
                ) : (
                  <span>Select Wallet</span>
                )}
              </button>
            </div>
          </div>

          {/* Wallet Balance Strip */}
          {!session ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-surface-2 px-4 py-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  Wallet balance
                </p>
                <p className="mt-0.5 text-xs text-ink-faint">
                  Connect an EVM, Solana, or Cosmos Hub mainnet wallet to inspect settled balances.
                </p>
              </div>
              <Button variant="primary" onClick={openConnectModal}>
                Select Wallet
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-surface-2 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-3">
                <span className="uppercase tracking-[0.12em] text-ink-muted">Wallet balance</span>
                <span className="type-mono text-sm text-ink">
                  {session.balanceLabel ?? 'Connected'}
                </span>
              </div>
              <Chip tone="gold">{CHAINS[session.chainKey].shortName}</Chip>
            </div>
          )}

          {loadError ? (
            <div className="rounded-md border border-status-danger/40 bg-surface-2 p-4 text-xs">
              <p className="text-status-danger">{loadError}</p>
              <Button
                variant="secondary"
                className="mt-3"
                onClick={() => {
                  void fetchSummary();
                }}
              >
                Retry
              </Button>
            </div>
          ) : loading || !summary ? (
            <div className="grid grid-cols-2 gap-3 min-[600px]:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <Skeleton key={idx} className="h-[92px] w-full" />
              ))}
            </div>
          ) : (
            <>
              {/* KPI Row: 4 cards (2-col on portrait, 4-col on tablet & desktop) */}
              <div className="grid grid-cols-2 gap-3 min-[600px]:grid-cols-4">
                {summary.kpis.map((kpi, idx) => (
                  <div
                    key={kpi.id}
                    className="card-lift flex h-[92px] flex-col justify-between rounded-md border border-line bg-surface-2 p-3"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                        <Scramble
                          lines={[kpi.label]}
                          seed={700 + idx * 13}
                          durationMs={280}
                          trigger={revealed ? 1 : 0}
                          inline
                        />
                      </span>
                      {kpi.chip ? (
                        <Chip tone="gold" className="hidden min-[600px]:inline-flex">
                          {kpi.chip}
                        </Chip>
                      ) : null}
                    </div>

                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="type-mono text-[18px] leading-none text-ink min-[821px]:text-[22px]">
                          <CountUp value={kpi.value} ready={revealed} />
                        </p>
                        <p
                          className={`type-mono mt-1 text-[11px] ${
                            kpi.deltaPositive ? 'text-status-ok' : 'text-status-danger'
                          }`}
                        >
                          {kpi.delta}
                        </p>
                      </div>
                      <SparklineSvg points={kpi.sparkline} id={kpi.id} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Payout Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-line bg-surface-2 px-4 py-3.5">
                <div className="flex flex-wrap items-baseline gap-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                      Upcoming Payout
                    </p>
                    <p className="type-mono mt-0.5 text-2xl text-ink">
                      <CountUp value={formatUsd(summary.upcomingPayoutUsd)} ready={revealed} />
                    </p>
                  </div>
                  <span className="text-xs text-ink-faint">{summary.payoutHint}</span>
                </div>

                {session ? (
                  <Button variant="primary" onClick={handleRequestPayout}>
                    <span className="inline-flex items-center gap-1.5">
                      Request Payment <ArrowRightIcon size={14} />
                    </span>
                  </Button>
                ) : (
                  <Tooltip label="Connect a wallet">
                    <Button variant="primary" disabled>
                      <span className="inline-flex items-center gap-1.5">
                        Request Payment <ArrowRightIcon size={14} />
                      </span>
                    </Button>
                  </Tooltip>
                )}
              </div>

              {/* Output 3D Bar Chart + Latest News */}
              <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
                <OutputChart3D series={summary.outputSeries} />

                <div className="surface-card flex flex-col justify-between rounded-lg p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-medium tracking-tight text-ink">Latest News</h3>
                    <span className="type-mono text-[11px] text-ink-faint">Feed</span>
                  </div>
                  <div className="space-y-3">
                    {summary.news.map((item) => (
                      <article
                        key={item.id}
                        className="rounded-md border border-line bg-surface-2 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-medium text-ink">{item.title}</h4>
                          <span className="type-mono shrink-0 text-[10px] text-ink-faint">
                            {item.relativeTime}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                          {item.excerpt}
                        </p>
                        <span className="mt-2 inline-block font-mono text-[10px] uppercase tracking-wider text-gold">
                          {item.source}
                        </span>
                      </article>
                    ))}
                  </div>
                </div>
              </div>

              {/* Renewable Opportunities (4 tiles; 2-col on portrait, 4-col on tablet & desktop) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium tracking-tight text-ink">
                    Renewable Opportunities
                  </h3>
                  <Link to="/market" className="text-xs text-gold hover:underline">
                    View all assets
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-3 min-[600px]:grid-cols-4">
                  {filteredOpportunities.map((asset) => {
                    const Icon = SOURCE_ICON[asset.source];
                    return (
                      <div
                        key={asset.id}
                        className="flex flex-col justify-between rounded-md border border-line bg-surface-2 p-3.5 transition-[transform,border-color] duration-micro ease-coren-out hover:-translate-y-[2px] hover:border-line-strong"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-gold/40 bg-surface text-gold">
                              <Icon size={18} />
                            </span>
                            <span className="type-mono text-[11px] text-status-ok">
                              {asset.apyPercent.toFixed(1)}% APY
                            </span>
                          </div>
                          <p className="mt-3 text-sm font-medium text-ink">{asset.name}</p>
                          <p className="type-mono text-xs text-ink-muted">
                            {asset.capacityValue.toFixed(1)} {asset.capacityUnit} ·{' '}
                            {asset.priceNative} {asset.nativeSymbol}
                          </p>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              handleBuyAsset(asset);
                            }}
                            className="focus-ring rounded-sm bg-ink px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-on-gold hover:opacity-90"
                          >
                            Buy
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleRentAsset(asset);
                            }}
                            className="focus-ring rounded-sm border border-line bg-surface px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink hover:border-gold"
                          >
                            Rent
                          </button>
                          <Link
                            to={`/market?asset=${asset.id}`}
                            className="focus-ring rounded-sm px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted hover:text-ink"
                          >
                            Details
                          </Link>
                          <FeePopover action="buy" chain={asset.chain} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Portrait bottom tab bar (<600px) */}
      <nav
        aria-label="Mobile workspace tabs"
        className="mt-4 grid grid-cols-4 gap-1 border-t border-line pt-3 min-[600px]:hidden"
      >
        <button
          type="button"
          onClick={() => {
            setActiveSidebar('Dashboard');
          }}
          className="focus-ring flex flex-col items-center gap-1 rounded-sm py-1 text-[10px] font-medium text-gold"
        >
          <DashboardIcon size={16} />
          <span>Dashboard</span>
        </button>
        <Link
          to="/market"
          className="focus-ring flex flex-col items-center gap-1 rounded-sm py-1 text-[10px] font-medium text-ink-muted"
        >
          <MarketIcon size={16} />
          <span>Market</span>
        </Link>
        <Link
          to="/rent"
          className="focus-ring flex flex-col items-center gap-1 rounded-sm py-1 text-[10px] font-medium text-ink-muted"
        >
          <RentalsIcon size={16} />
          <span>Rent</span>
        </Link>
        <Link
          to="/portfolio"
          className="focus-ring flex flex-col items-center gap-1 rounded-sm py-1 text-[10px] font-medium text-ink-muted"
        >
          <WalletIcon size={16} />
          <span>Wallet</span>
        </Link>
      </nav>
    </section>
  );
});
