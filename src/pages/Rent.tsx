import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Eyebrow } from '@/components/Eyebrow';
import { MinusIcon, PlusIcon } from '@/components/Icons';
import { LineReveal } from '@/components/LineReveal';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Select } from '@/components/Select';
import { Skeleton } from '@/components/Skeleton';
import { CHAINS } from '@/config/chains';
import { SITE } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { api, type Asset, type Rental } from '@/lib/data';
import { FeePopover } from '@/wallet/FeePopover';
import { useWalletStore } from '@/wallet/store';

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function Rent() {
  useDocumentTitle(SITE.pages.rent.title);
  const { openCheckout } = useWalletStore();

  const [assets, setAssets] = useState<readonly Asset[]>([]);
  const [rentals, setRentals] = useState<readonly Rental[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [unit, setUnit] = useState<'hours' | 'days'>('hours');
  const [durationCount, setDurationCount] = useState(12);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const [assetPage, activeRentals] = await Promise.all([
          api.listAssets({ rentableOnly: true, pageSize: 24 }),
          api.listRentals(),
        ]);
        if (!mounted) return;
        setAssets(assetPage.items);
        setRentals(activeRentals);
        if (assetPage.items[0]) {
          setSelectedAssetId(assetPage.items[0].id);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? assets[0] ?? null,
    [assets, selectedAssetId],
  );

  const durationHours = unit === 'days' ? durationCount * 24 : durationCount;
  const hourlyRate = selectedAsset ? selectedAsset.dailyRateNative / 24 : 0;
  const subtotal = Number((hourlyRate * durationHours).toFixed(8));
  const feeBreakdown = selectedAsset
    ? api.estimateFees('rent', subtotal, selectedAsset.chain, selectedAsset.nativeSymbol)
    : null;

  const handleCreateRental = () => {
    if (!selectedAsset || !feeBreakdown) return;
    openCheckout({
      action: 'rent',
      title: `Lease ${selectedAsset.name}`,
      subtitle: `${String(durationCount)} ${unit} dispatch allocation · ${selectedAsset.facility}`,
      chain: selectedAsset.chain,
      amountNative: subtotal,
      nativeSymbol: selectedAsset.nativeSymbol,
      recipientAddress: selectedAsset.sellerAddress,
      listingId: selectedAsset.listingId,
      durationHours,
      fee: feeBreakdown,
    });
  };

  const handleExtend = (rental: Rental) => {
    const extAmount = Number((rental.ratePerHourNative * 24).toFixed(8));
    const fee = api.estimateFees('rent', extAmount, rental.chain, rental.nativeSymbol);
    openCheckout({
      action: 'extend',
      title: `Extend ${rental.assetName}`,
      subtitle: '+24 hours lease extension',
      chain: rental.chain,
      amountNative: extAmount,
      nativeSymbol: rental.nativeSymbol,
      listingId: rental.listingId,
      durationHours: 24,
      fee,
    });
  };

  const handleEndEarly = (rental: Rental) => {
    const fee = api.estimateFees('rent', 0, rental.chain, rental.nativeSymbol);
    openCheckout({
      action: 'end-rental',
      title: `End Lease Early`,
      subtitle: rental.assetName,
      chain: rental.chain,
      amountNative: 0,
      nativeSymbol: rental.nativeSymbol,
      listingId: rental.listingId,
      fee,
    });
  };

  return (
    <AppShell>
      <div className="space-y-10">
        <header className="border-b border-line pb-6">
          <Eyebrow>Capacity Leases</Eyebrow>
          <LineReveal
            as="h1"
            lines={[SITE.pages.rent.title]}
            goldWords={[SITE.pages.rent.title]}
            className="type-h2-b mt-3"
          />
          <p className="type-body mt-2">{SITE.pages.rent.description}</p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          {/* Lease Configurator */}
          <section className="surface-card space-y-5 rounded-lg p-6">
            <h2 className="text-sm font-medium text-ink">Configure Lease Window</h2>

            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ) : (
              <>
                <Select
                  label="Rentable Asset"
                  value={selectedAsset?.id ?? ''}
                  onChange={(e) => {
                    setSelectedAssetId(e.target.value);
                  }}
                  options={assets.map((a) => ({
                    value: a.id,
                    label: `${a.name} (${String(a.capacityValue)} ${a.capacityUnit} · ${CHAINS[a.chain].shortName})`,
                  }))}
                />

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <SegmentedControl
                    ariaLabel="Lease duration unit"
                    value={unit}
                    onChange={setUnit}
                    options={[
                      { value: 'hours', label: 'Hours' },
                      { value: 'days', label: 'Days' },
                    ]}
                  />

                  <div className="inline-flex items-center gap-3 rounded-pill border border-line bg-surface-2 px-3 py-1.5">
                    <button
                      type="button"
                      aria-label="Decrease duration"
                      onClick={() => {
                        setDurationCount((c) => Math.max(1, c - 1));
                      }}
                      className="focus-ring rounded-full p-1 text-ink-muted hover:text-ink"
                    >
                      <MinusIcon size={14} />
                    </button>
                    <span className="type-mono min-w-[64px] text-center text-sm text-ink">
                      {durationCount} {unit}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase duration"
                      onClick={() => {
                        setDurationCount((c) => Math.min(365, c + 1));
                      }}
                      className="focus-ring rounded-full p-1 text-ink-muted hover:text-ink"
                    >
                      <PlusIcon size={14} />
                    </button>
                  </div>
                </div>

                {feeBreakdown && selectedAsset ? (
                  <div className="space-y-2 rounded-md border border-line bg-surface-2 p-4 text-xs">
                    <div className="flex justify-between text-ink-muted">
                      <span>Hourly rate × {durationHours} hrs</span>
                      <span className="type-mono text-ink">
                        {subtotal} {selectedAsset.nativeSymbol}
                      </span>
                    </div>
                    <div className="flex justify-between text-ink-muted">
                      <span>
                        Platform + network fee ({(feeBreakdown.platformFeeBps / 100).toFixed(2)}%)
                      </span>
                      <span className="type-mono text-ink">
                        {(
                          feeBreakdown.platformFeeNative + feeBreakdown.networkFeeEstimateNative
                        ).toFixed(6)}{' '}
                        {selectedAsset.nativeSymbol}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-line pt-2 font-medium text-ink">
                      <span>Total due</span>
                      <span className="type-mono text-gold-hi">
                        {feeBreakdown.totalNative} {selectedAsset.nativeSymbol}
                      </span>
                    </div>
                  </div>
                ) : null}

                <div className="flex items-center gap-2">
                  <Button variant="primary" className="flex-1" onClick={handleCreateRental}>
                    Lease Capacity
                  </Button>
                  {selectedAsset ? <FeePopover action="rent" chain={selectedAsset.chain} /> : null}
                </div>
              </>
            )}
          </section>

          {/* Active Rentals */}
          <section className="surface-card space-y-4 rounded-lg p-6">
            <h2 className="text-sm font-medium text-ink">Active Rentals</h2>

            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : rentals.length === 0 ? (
              <p className="text-xs text-ink-muted">No active lease contracts.</p>
            ) : (
              <div className="space-y-3">
                {rentals.map((rental) => (
                  <div
                    key={rental.id}
                    className="rounded-md border border-line bg-surface-2 p-4 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-ink">{rental.assetName}</p>
                        <p className="type-mono mt-1 text-ink-muted">
                          {rental.ratePerHourNative} {rental.nativeSymbol}/hr ·{' '}
                          {CHAINS[rental.chain].shortName}
                        </p>
                      </div>
                      <Chip tone="ok" dot>
                        {formatCountdown(rental.endsAtMs - nowMs)}
                      </Chip>
                    </div>
                    <div className="mt-3 flex gap-2 border-t border-line pt-3">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          handleExtend(rental);
                        }}
                      >
                        Extend +24h
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          handleEndEarly(rental);
                        }}
                      >
                        End early
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
