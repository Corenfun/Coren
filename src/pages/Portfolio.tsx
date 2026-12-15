import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Eyebrow } from '@/components/Eyebrow';
import { ExternalLinkIcon } from '@/components/Icons';
import { LineReveal } from '@/components/LineReveal';
import { Select } from '@/components/Select';
import { Skeleton } from '@/components/Skeleton';
import { Table, type TableColumn } from '@/components/Table';
import { CHAINS, getExplorerTxUrl, type ChainKey } from '@/config/chains';
import { getUsableEvmChains } from '@/config/env';
import { SITE } from '@/config/site';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { api, type Asset, type Listing, type Rental, type Tx } from '@/lib/data';
import { formatUsd, truncateAddress } from '@/lib/format';
import { useWalletStore } from '@/wallet/store';
import { WalletNotDetected } from '@/wallet/WalletNotDetected';

export function Portfolio() {
  useDocumentTitle(SITE.pages.portfolio.title);
  const { session, openConnectModal, pushToast } = useWalletStore();

  const [holdings, setHoldings] = useState<readonly Asset[]>([]);
  const [rentals, setRentals] = useState<readonly Rental[]>([]);
  const [listings, setListings] = useState<readonly Listing[]>([]);
  const [txs, setTxs] = useState<readonly Tx[]>([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [chainFilter, setChainFilter] = useState<ChainKey | 'all'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | '30d'>('all');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const [assetsRes, rentalsRes, listingsRes, txsRes] = await Promise.all([
          api.listAssets({ pageSize: 4 }),
          api.listRentals(),
          api.listListings(),
          api.listTransactions(),
        ]);
        if (!mounted) return;
        setHoldings(assetsRes.items);
        setRentals(rentalsRes);
        setListings(listingsRes);
        setTxs(txsRes);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const filteredTxs = useMemo(() => {
    const now = Date.now();
    return txs.filter((tx) => {
      if (typeFilter !== 'all' && tx.action !== typeFilter) return false;
      if (chainFilter !== 'all' && tx.chain !== chainFilter) return false;
      if (dateFilter !== 'all') {
        const days = dateFilter === '7d' ? 7 : 30;
        const ts = Date.parse(tx.timestampIso);
        if (now - ts > days * 86_400_000) return false;
      }
      return true;
    });
  }, [txs, typeFilter, chainFilter, dateFilter]);

  const handleExportCsv = () => {
    const header = 'ID,Action,Asset,Chain,Amount,Symbol,USD,Status,Hash,Timestamp';
    const rows = filteredTxs.map((tx) =>
      [
        tx.id,
        tx.action,
        `"${tx.assetName}"`,
        tx.chain,
        tx.amountNative,
        tx.nativeSymbol,
        tx.amountUsd,
        tx.status,
        tx.hash,
        tx.timestampIso,
      ].join(','),
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coren-history-${String(Date.now())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported settlement history CSV.', 'ok');
  };

  const holdingsColumns: readonly TableColumn<Asset>[] = [
    { key: 'name', header: 'Asset', render: (a) => <span className="font-medium">{a.name}</span> },
    {
      key: 'cap',
      header: 'Position',
      align: 'right',
      render: (a) => (
        <span className="type-mono">
          {a.capacityValue} {a.capacityUnit}
        </span>
      ),
    },
    {
      key: 'val',
      header: 'Value',
      align: 'right',
      render: (a) => <span className="type-mono">{formatUsd(a.priceUsd)}</span>,
    },
    {
      key: 'chain',
      header: 'Mainnet',
      render: (a) => <Chip tone="gold">{CHAINS[a.chain].shortName}</Chip>,
    },
  ];

  const rentalsColumns: readonly TableColumn<Rental>[] = [
    { key: 'name', header: 'Leased Asset', render: (r) => r.assetName },
    {
      key: 'rate',
      header: 'Rate',
      align: 'right',
      render: (r) => (
        <span className="type-mono">
          {r.ratePerHourNative} {r.nativeSymbol}/hr
        </span>
      ),
    },
    {
      key: 'status',
      header: 'State',
      render: (r) => (
        <Chip tone="ok" dot>
          {r.status}
        </Chip>
      ),
    },
  ];

  const listingsColumns: readonly TableColumn<Listing>[] = [
    { key: 'name', header: 'Listing', render: (l) => l.assetName },
    {
      key: 'qty',
      header: 'Quantity',
      align: 'right',
      render: (l) => (
        <span className="type-mono">
          {l.quantity} {l.unit}
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Ask',
      align: 'right',
      render: (l) => (
        <span className="type-mono">
          {l.priceNative} {l.nativeSymbol}
        </span>
      ),
    },
    { key: 'status', header: 'Status', render: (l) => <Chip tone="gold">{l.status}</Chip> },
  ];

  const txColumns: readonly TableColumn<Tx>[] = [
    { key: 'action', header: 'Type', render: (t) => <Chip tone="neutral">{t.action}</Chip> },
    { key: 'asset', header: 'Asset', render: (t) => t.assetName },
    {
      key: 'amt',
      header: 'Amount',
      align: 'right',
      render: (t) => (
        <span className="type-mono">
          {t.amountNative} {t.nativeSymbol}
        </span>
      ),
    },
    {
      key: 'chain',
      header: 'Chain',
      render: (t) => CHAINS[t.chain].shortName,
    },
    {
      key: 'hash',
      header: 'Explorer',
      align: 'right',
      render: (t) => (
        <a
          href={getExplorerTxUrl(t.chain, t.hash)}
          target="_blank"
          rel="noreferrer"
          className="type-mono inline-flex items-center gap-1 text-gold hover:underline"
        >
          {truncateAddress(t.hash)}
          <ExternalLinkIcon size={12} />
        </a>
      ),
    },
  ];

  return (
    <AppShell>
      <div className="space-y-10">
        <header className="border-b border-line pb-6">
          <Eyebrow>Mainnet Custody</Eyebrow>
          <LineReveal
            as="h1"
            lines={[SITE.pages.portfolio.title]}
            goldWords={[SITE.pages.portfolio.title]}
            className="type-h2-b mt-3"
          />
          <p className="type-body mt-2">{SITE.pages.portfolio.description}</p>
        </header>

        {!session ? <WalletNotDetected onConnectClick={openConnectModal} /> : null}

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : (
          <div className="space-y-8">
            <section className="space-y-3">
              <h2 className="text-sm font-medium text-ink">Holdings</h2>
              <Table columns={holdingsColumns} rows={holdings} rowKey={(a) => a.id} />
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="space-y-3">
                <h2 className="text-sm font-medium text-ink">Active Rentals</h2>
                <Table columns={rentalsColumns} rows={rentals} rowKey={(r) => r.id} />
              </section>
              <section className="space-y-3">
                <h2 className="text-sm font-medium text-ink">My Listings</h2>
                <Table columns={listingsColumns} rows={listings} rowKey={(l) => l.id} />
              </section>
            </div>

            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 className="text-sm font-medium text-ink">Settlement History</h2>
                <div className="flex flex-wrap items-end gap-3">
                  <Select
                    label="Type"
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value);
                    }}
                    options={[
                      { value: 'all', label: 'All types' },
                      { value: 'Buy', label: 'Buy' },
                      { value: 'Sell', label: 'Sell' },
                      { value: 'Rent', label: 'Rent' },
                      { value: 'Payout', label: 'Payout' },
                    ]}
                  />
                  <Select
                    label="Chain"
                    value={chainFilter}
                    onChange={(e) => {
                      setChainFilter(e.target.value as ChainKey | 'all');
                    }}
                    options={[
                      { value: 'all', label: 'All chains' },
                      ...getUsableEvmChains().map((k) => ({
                        value: k,
                        label: CHAINS[k].shortName,
                      })),
                    ]}
                  />
                  <Select
                    label="Date"
                    value={dateFilter}
                    onChange={(e) => {
                      setDateFilter(e.target.value as 'all' | '7d' | '30d');
                    }}
                    options={[
                      { value: 'all', label: 'All time' },
                      { value: '7d', label: 'Last 7 days' },
                      { value: '30d', label: 'Last 30 days' },
                    ]}
                  />
                  <Button variant="secondary" onClick={handleExportCsv}>
                    Export CSV
                  </Button>
                </div>
              </div>
              <Table columns={txColumns} rows={filteredTxs} rowKey={(t) => t.id} />
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default Portfolio;
