import { Link } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Eyebrow } from '@/components/Eyebrow';
import { LineReveal } from '@/components/LineReveal';
import { FEE_POLICY_COPY } from '@/config/fees';
import { SITE } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function Docs() {
  useDocumentTitle(SITE.pages.docs.title);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-3 border-b border-line pb-6">
          <Eyebrow>Protocol Specification</Eyebrow>
          <LineReveal
            as="h1"
            lines={['Coren Documentation']}
            goldWords={['Documentation']}
            className="type-h2-b"
          />
          <p className="type-body">{SITE.pages.docs.description}</p>
        </header>

        <div className="grid gap-5 md:grid-cols-2">
          <section className="surface-card space-y-3 rounded-lg p-6">
            <Chip tone="gold">Atomic Fee Model</Chip>
            <h2 className="text-base font-medium text-ink">Single-Transaction Fee Settlement</h2>
            <ul className="space-y-2 text-xs leading-relaxed text-ink-muted">
              <li>{FEE_POLICY_COPY.buy}</li>
              <li>{FEE_POLICY_COPY.sell}</li>
              <li>{FEE_POLICY_COPY.rent}</li>
            </ul>
            <p className="text-xs text-ink-faint">
              Every trade computes fees in smallest integer units (wei / lamports / uatom) using
              BigInt floor arithmetic and bundles protocol fee transfers atomically with settlement.
            </p>
          </section>

          <section className="surface-card space-y-3 rounded-lg p-6">
            <Chip tone="ok" dot>
              Safety Guards
            </Chip>
            <h2 className="text-base font-medium text-ink">Pre-Sign Simulation & Mainnet Only</h2>
            <ul className="space-y-2 text-xs leading-relaxed text-ink-muted">
              <li>
                EVM executes staticCall + estimateGas and verifies chainId right before signing.
              </li>
              <li>Solana builds an atomic VersionedTransaction and runs simulateTransaction.</li>
              <li>Cosmos Hub enforces gas simulation before broadcasting dual MsgSend payloads.</li>
            </ul>
          </section>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link to="/market" className="focus-ring rounded-pill">
            <Button variant="primary">Explore Market</Button>
          </Link>
          <Link to="/status" className="focus-ring rounded-pill">
            <Button variant="secondary">Inspect Mainnet Status</Button>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
