import { AppShell } from '@/components/AppShell';
import { Chip } from '@/components/Chip';
import { Eyebrow } from '@/components/Eyebrow';
import { LineReveal } from '@/components/LineReveal';
import { CHAINS } from '@/config/chains';
import { DEMO_REASON, env } from '@/config/env';
import { FEE_RECIPIENT_STATUS } from '@/config/fees';
import { SITE } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function Status() {
  useDocumentTitle(SITE.pages.status.title);

  const checks = [
    {
      name: 'Ethereum Mainnet (EVM)',
      ok: env.availability.evm.enabled && FEE_RECIPIENT_STATUS.evm.valid,
      detail:
        env.availability.evm.reason ??
        FEE_RECIPIENT_STATUS.evm.reason ??
        `Contract ${env.marketplaceContract1 ?? 'pending'} · Cap ${String(env.txCapEvmEth)} ETH`,
    },
    {
      name: 'Solana Mainnet-Beta',
      ok: env.availability.solana.enabled && FEE_RECIPIENT_STATUS.solana.valid,
      detail:
        env.availability.solana.reason ??
        FEE_RECIPIENT_STATUS.solana.reason ??
        `Dedicated RPC active · Cap ${String(env.txCapSol)} SOL`,
    },
    {
      name: 'Cosmos Hub (cosmoshub-4)',
      ok: env.availability.cosmos.enabled && FEE_RECIPIENT_STATUS.cosmos.valid,
      detail:
        env.availability.cosmos.reason ??
        FEE_RECIPIENT_STATUS.cosmos.reason ??
        `RPC active · Cap ${String(env.txCapAtom)} ATOM`,
    },
    {
      name: CHAINS.base.name,
      ok: env.availability.base.enabled,
      detail: env.availability.base.reason ?? 'L2 checkout enabled via VITE_ENABLE_L2',
    },
    {
      name: CHAINS.robinhood.name,
      ok: env.availability.robinhood.enabled && FEE_RECIPIENT_STATUS.evm.valid,
      detail:
        env.availability.robinhood.reason ??
        FEE_RECIPIENT_STATUS.evm.reason ??
        `Contract ${env.marketplaceContract4663 ?? 'pending'} · Cap ${String(env.txCapEvmEth)} ETH`,
    },
  ] as const;

  const rows = env.checkoutEnabled
    ? checks
    : checks.map((check) => ({ ...check, ok: false, detail: DEMO_REASON }));

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-3 border-b border-line pb-6">
          <Eyebrow>Mainnet Telemetry</Eyebrow>
          <LineReveal
            as="h1"
            lines={['Settlement Readiness']}
            goldWords={['Readiness']}
            className="type-h2-b"
          />
          <p className="type-body">{SITE.pages.status.description}</p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          {rows.map((item) => (
            <section
              key={item.name}
              className="surface-card card-lift flex flex-col justify-between gap-4 rounded-lg p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-medium text-ink">{item.name}</h2>
                <Chip tone={item.ok ? 'ok' : 'warn'} dot>
                  {item.ok ? 'Ready' : 'Guarded'}
                </Chip>
              </div>
              <p className="type-mono text-xs text-ink-muted">{item.detail}</p>
            </section>
          ))}
        </div>

        <section className="surface-card rounded-lg p-5 text-xs text-ink-muted">
          <p className="font-medium text-ink">Validated Platform Fee Recipients</p>
          <dl className="mt-3 grid gap-3 sm:grid-cols-3">
            {(['evm', 'solana', 'cosmos'] as const).map((family) => {
              const status = FEE_RECIPIENT_STATUS[family];
              return (
                <div key={family} className="rounded-md border border-line bg-surface-2 p-3">
                  <dt className="flex items-center justify-between uppercase tracking-wider text-ink-faint">
                    <span>{family}</span>
                    <Chip tone={status.valid ? 'ok' : 'danger'} dot>
                      {status.valid ? 'Valid' : 'Invalid'}
                    </Chip>
                  </dt>
                  <dd className="type-mono mt-2 break-all text-[11px] text-ink">
                    {status.address}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      </div>
    </AppShell>
  );
}
