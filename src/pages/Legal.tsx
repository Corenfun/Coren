import type { ReactNode } from 'react';
import { AppShell } from '@/components/AppShell';
import { Chip } from '@/components/Chip';
import { Eyebrow } from '@/components/Eyebrow';
import { LineReveal } from '@/components/LineReveal';
import { SITE } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

interface LegalDocumentProps {
  title: string;
  eyebrow: string;
  lines: readonly string[];
  goldWords: readonly string[];
  summary: string;
  children: ReactNode;
}

function LegalDocument({
  title,
  eyebrow,
  lines,
  goldWords,
  summary,
  children,
}: LegalDocumentProps) {
  useDocumentTitle(title);

  return (
    <AppShell>
      <article className="mx-auto max-w-3xl space-y-8">
        <header className="space-y-4 border-b border-line pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Eyebrow>{eyebrow}</Eyebrow>
            {eyebrow.startsWith('Legal') ? (
              <Chip tone="warn" dot>
                Draft — review with counsel
              </Chip>
            ) : null}
          </div>
          <LineReveal as="h1" lines={lines} goldWords={goldWords} className="type-h2-b" />
          <p className="type-body">{summary}</p>
        </header>

        <div className="surface-card space-y-6 rounded-lg p-6 text-sm leading-relaxed text-ink-muted">
          {children}
        </div>
      </article>
    </AppShell>
  );
}

export function Terms() {
  return (
    <LegalDocument
      title={SITE.pages.terms.title}
      eyebrow="Legal · Terms"
      lines={['Terms of Use']}
      goldWords={['Terms']}
      summary={SITE.pages.terms.description}
    >
      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">1. Non-Custodial Mainnet Interface</h2>
        <p>
          Coren provides a client-side software interface for discovering clean-energy asset
          listings and preparing self-custodied mainnet settlement transactions across Ethereum
          Mainnet, Solana Mainnet-Beta, and Cosmos Hub. Coren never holds private keys, recovery
          phrases, or escrowed funds off-chain.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">2. Finality & Protocol Fees</h2>
        <p>
          Every buy, sell, and rental transaction is final once confirmed on its underlying mainnet.
          Protocol fees (1.00% buy, 1.00% sell deducted from seller proceeds, 2.50% rent on total
          lease amount) and estimated network gas are displayed prior to wallet signature.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">3. Spend Guards & Eligibility</h2>
        <p>
          Per-transaction spend caps and pre-sign simulations exist as technical safeguards only and
          do not constitute financial advice, regulated brokerage, or a guarantee of underlying
          asset delivery. Users are responsible for local regulatory compliance.
        </p>
      </section>
    </LegalDocument>
  );
}

export function Privacy() {
  return (
    <LegalDocument
      title={SITE.pages.privacy.title}
      eyebrow="Legal · Privacy"
      lines={['Privacy Policy']}
      goldWords={['Privacy']}
      summary={SITE.pages.privacy.description}
    >
      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">1. Zero Cookies or Analytics by Default</h2>
        <p>
          Coren sets zero tracking cookies and loads zero third-party analytics, advertising pixels,
          or remote font CDNs. If privacy-preserving metrics are introduced later, they will never
          collect wallet addresses, transaction hashes, or signatures.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">2. Local Session Persistence</h2>
        <p>
          To support silent reconnection across reloads without unprompted wallet popups, the client
          stores only the selected wallet identifier and public address in browser{' '}
          <code className="type-mono text-gold-hi">localStorage</code>. Private keys, seeds, and raw
          signatures are never read or stored.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">3. Public RPC & Ledger Activity</h2>
        <p>
          Network requests are made exclusively to configured mainnet RPC endpoints and block
          explorers. Confirmed transactions become permanently visible on public blockchains.
        </p>
      </section>
    </LegalDocument>
  );
}

export function Disclosures() {
  return (
    <LegalDocument
      title={SITE.pages.disclosures.title}
      eyebrow="Legal · Risk"
      lines={['Risk Disclosure']}
      goldWords={['Risk']}
      summary={SITE.pages.disclosures.description}
    >
      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">1. Mainnet Financial Risk</h2>
        <p>
          Transactions are final and settle on mainnet. Digital assets involve risk, including smart
          contract vulnerabilities, validator finality delays, oracle or metering discrepancies, and
          native token volatility.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">2. Audit & Deployment Status</h2>
        <p>
          Before broad mainnet usage, review the deployment checklist, verify contract source code
          on Etherscan, confirm atomic fee routing with minimal amounts, and confirm independent
          audit completion for <code className="type-mono text-gold-hi">CorenMarket.sol</code>.
        </p>
      </section>
    </LegalDocument>
  );
}

export function About() {
  return (
    <LegalDocument
      title={SITE.pages.about.title}
      eyebrow="About"
      lines={['About Coren']}
      goldWords={['Coren']}
      summary={SITE.pages.about.description}
    >
      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">What this is</h2>
        <p>
          Coren shows how a marketplace for energy credits, storage capacity and compute budgets
          could work. You can browse listings, filter them, and see how fees are calculated.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-medium text-ink">What is not real</h2>
        <p>
          Every listing, facility, yield, dashboard figure, portfolio entry and news item is sample
          data. None of it is linked to a real energy asset, so buying and renting are turned off.
          The smart contract has not had an independent audit.
        </p>
      </section>

      <section className="space-y-2">
        <h2 id="contact" className="text-base font-medium text-ink">Contact</h2>
        <p>
          Open an issue on{' '}
          <a
            className="text-gold underline"
            href="https://github.com/Corenfun/Coren/issues"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>{' '}
          or message{' '}
          <a
            className="text-gold underline"
            href="https://x.com/Coren_fun"
            target="_blank"
            rel="noopener noreferrer"
          >
            @Coren_fun on X
          </a>
          .
        </p>
      </section>
    </LegalDocument>
  );
}
