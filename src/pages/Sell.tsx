import { useMemo, useState } from 'react';
import { z } from 'zod';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Eyebrow } from '@/components/Eyebrow';
import { Input } from '@/components/Input';
import { LineReveal } from '@/components/LineReveal';
import { Select } from '@/components/Select';
import { Toggle } from '@/components/Toggle';
import { CHAINS, type ChainKey } from '@/config/chains';
import { getUsableEvmChains } from '@/config/env';
import { SITE } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { api } from '@/lib/data';
import { FeePopover } from '@/wallet/FeePopover';
import { useWalletStore } from '@/wallet/store';

const step1Schema = z.object({
  assetType: z.enum(['Credits', 'Storage', 'Compute']),
  capacity: z.coerce.number().positive('Capacity must be greater than 0'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
});

const step2Schema = z.object({
  chain: z.enum(['ethereum', 'base', 'polygon', 'robinhood']),
  priceNative: z.coerce.number().positive('Price must be positive'),
});

const step3Schema = z.object({
  durationDays: z.coerce.number().int().min(1, 'Minimum 1 day').max(365, 'Max 365 days'),
  rentable: z.boolean(),
  dailyRateNative: z.coerce.number().min(0),
});

const SELL_STEPS = ['Asset', 'Price & Chain', 'Terms', 'Review'] as const;

export function Sell() {
  useDocumentTitle(SITE.pages.sell.title);
  const { session, openConnectModal, sell } = useWalletStore();

  const usableChains = useMemo(() => getUsableEvmChains(), []);
  const [step, setStep] = useState(0);
  const [assetType, setAssetType] = useState<'Credits' | 'Storage' | 'Compute'>('Credits');
  const [capacity, setCapacity] = useState('15.0');
  const [quantity, setQuantity] = useState('1');
  const [chain, setChain] = useState<ChainKey>(() => usableChains[0] ?? 'robinhood');
  const [priceNative, setPriceNative] = useState('0.0005');
  const [durationDays, setDurationDays] = useState('30');
  const [rentable, setRentable] = useState(true);
  const [dailyRateNative, setDailyRateNative] = useState('0.008');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const nativeSymbol: 'ETH' | 'SOL' | 'ATOM' =
    chain === 'solana' ? 'SOL' : chain === 'cosmos' ? 'ATOM' : 'ETH';

  const handleNext = () => {
    setErrors({});
    if (step === 0) {
      const res = step1Schema.safeParse({ assetType, capacity, quantity });
      if (!res.success) {
        const nextErr: Record<string, string> = {};
        for (const issue of res.error.issues) {
          const k = String(issue.path[0] ?? 'form');
          nextErr[k] = issue.message;
        }
        setErrors(nextErr);
        return;
      }
      setStep(1);
      return;
    }

    if (step === 1) {
      const res = step2Schema.safeParse({ chain, priceNative });
      if (!res.success) {
        const nextErr: Record<string, string> = {};
        for (const issue of res.error.issues) {
          nextErr[String(issue.path[0] ?? 'form')] = issue.message;
        }
        setErrors(nextErr);
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      const res = step3Schema.safeParse({ durationDays, rentable, dailyRateNative });
      if (!res.success || (rentable && Number(dailyRateNative) <= 0)) {
        const nextErr: Record<string, string> = {};
        if (!res.success) {
          for (const issue of res.error.issues) {
            nextErr[String(issue.path[0] ?? 'form')] = issue.message;
          }
        }
        if (rentable && Number(dailyRateNative) <= 0) {
          nextErr['dailyRateNative'] = 'Daily rental rate must exceed 0 when rentable is enabled.';
        }
        setErrors(nextErr);
        return;
      }
      setStep(3);
    }
  };

  const priceNum = Number(priceNative) || 0;
  const feeBreakdown = api.estimateFees('sell', priceNum, chain, nativeSymbol);

  const handleSubmitListing = () => {
    if (!session) {
      openConnectModal();
      return;
    }
    sell({
      assetType,
      capacity: Number(capacity),
      quantity: Number(quantity),
      priceNative: priceNum,
      chain,
      durationDays: Number(durationDays),
      rentable,
      dailyRateNative: rentable ? Number(dailyRateNative) : undefined,
    });
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-8">
        <header className="border-b border-line pb-6">
          <Eyebrow>Mainnet Issuance</Eyebrow>
          <LineReveal
            as="h1"
            lines={[SITE.pages.sell.title]}
            goldWords={[SITE.pages.sell.title]}
            className="type-h2-b mt-3"
          />
          <p className="type-body mt-2">{SITE.pages.sell.description}</p>
        </header>

        {/* Step Indicator */}
        <ol className="grid grid-cols-4 gap-2" aria-label="Listing creation progress">
          {SELL_STEPS.map((label, idx) => {
            const active = idx <= step;
            return (
              <li key={label} className="space-y-1.5">
                <div
                  className={`h-[2px] w-full rounded-full ${active ? 'bg-gold' : 'bg-surface-3'}`}
                />
                <span
                  className={`block font-mono text-[11px] uppercase tracking-wider ${
                    active ? 'text-gold-hi' : 'text-ink-faint'
                  }`}
                >
                  {idx + 1}. {label}
                </span>
              </li>
            );
          })}
        </ol>

        <section className="surface-card space-y-6 rounded-lg p-6">
          {step === 0 ? (
            <div className="space-y-4">
              <Select
                label="Asset Type"
                value={assetType}
                onChange={(e) => {
                  setAssetType(e.target.value as 'Credits' | 'Storage' | 'Compute');
                }}
                options={[
                  { value: 'Credits', label: 'Energy Credits (MWh)' },
                  { value: 'Storage', label: 'Storage Capacity (MWh)' },
                  { value: 'Compute', label: 'Compute Budget (CU)' },
                ]}
              />
              <Input
                label="Capacity per Unit"
                type="number"
                step="0.1"
                value={capacity}
                onChange={(e) => {
                  setCapacity(e.target.value);
                }}
                error={errors['capacity'] ?? null}
              />
              <Input
                label="Quantity"
                type="number"
                step="1"
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                }}
                error={errors['quantity'] ?? null}
              />
            </div>
          ) : null}

          {step === 1 ? (
            <div className="space-y-4">
              <Select
                label="Mainnet Settlement Chain"
                value={chain}
                onChange={(e) => {
                  setChain(e.target.value as ChainKey);
                }}
                options={usableChains.map((k) => ({
                  value: k,
                  label: `${CHAINS[k].name} (${CHAINS[k].nativeSymbol})`,
                }))}
              />
              <Input
                label={`Asking Price (${nativeSymbol})`}
                type="number"
                step="0.001"
                value={priceNative}
                onChange={(e) => {
                  setPriceNative(e.target.value);
                }}
                error={errors['priceNative'] ?? null}
                hint="Settled in native asset; protocol caps apply."
              />
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-5">
              <Input
                label="Listing Duration (Days)"
                type="number"
                value={durationDays}
                onChange={(e) => {
                  setDurationDays(e.target.value);
                }}
                error={errors['durationDays'] ?? null}
              />
              <Toggle
                checked={rentable}
                onChange={setRentable}
                label="Allow hourly/daily capacity rentals"
              />
              {rentable ? (
                <Input
                  label={`Daily Rental Rate (${nativeSymbol})`}
                  type="number"
                  step="0.001"
                  value={dailyRateNative}
                  onChange={(e) => {
                    setDailyRateNative(e.target.value);
                  }}
                  error={errors['dailyRateNative'] ?? null}
                />
              ) : null}
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium text-ink">Signature Payload Summary</span>
                <div className="flex items-center gap-2">
                  <Chip tone="gold">MAINNET</Chip>
                  <FeePopover action="sell" chain={chain} />
                </div>
              </div>
              <dl className="divide-y divide-line rounded-md border border-line bg-surface-2 px-4">
                <div className="flex justify-between py-2.5">
                  <dt className="text-ink-muted">Instrument</dt>
                  <dd className="type-mono text-ink">
                    {quantity} × {capacity} ({assetType})
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-ink-muted">Chain</dt>
                  <dd className="text-ink">{CHAINS[chain].name}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-ink-muted">Asking Price</dt>
                  <dd className="type-mono text-ink">
                    {priceNum} {nativeSymbol}
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-ink-muted">Fee Deducted From Proceeds</dt>
                  <dd className="type-mono text-ink">
                    {feeBreakdown.platformFeeNative} {nativeSymbol} (
                    {(feeBreakdown.platformFeeBps / 100).toFixed(2)}%)
                  </dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-ink-muted">Duration</dt>
                  <dd className="type-mono text-ink">{durationDays} days</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-ink-muted">Rental Terms</dt>
                  <dd className="type-mono text-ink">
                    {rentable ? `${dailyRateNative} ${nativeSymbol}/day` : 'Disabled'}
                  </dd>
                </div>
              </dl>
            </div>
          ) : null}

          <div className="flex items-center justify-between border-t border-line pt-4">
            <Button
              variant="ghost"
              disabled={step === 0}
              onClick={() => {
                setStep((s) => Math.max(0, s - 1));
              }}
            >
              Back
            </Button>

            {step < 3 ? (
              <Button variant="primary" onClick={handleNext}>
                Continue
              </Button>
            ) : (
              <Button variant="primary" onClick={handleSubmitListing}>
                {session ? 'Sign & Publish' : 'Select Wallet'}
              </Button>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
