import { useState } from 'react';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Eyebrow } from '@/components/Eyebrow';
import { ICON_SET, PlusIcon } from '@/components/Icons';
import { Input } from '@/components/Input';
import { Logo } from '@/components/Logo';
import { Modal } from '@/components/Modal';
import { Nav } from '@/components/Nav';
import { Pagination } from '@/components/Pagination';
import { Popover } from '@/components/Popover';
import { Scramble } from '@/components/Scramble';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Select } from '@/components/Select';
import { Skeleton } from '@/components/Skeleton';
import { Slider } from '@/components/Slider';
import { Table, type TableColumn } from '@/components/Table';
import { Tabs } from '@/components/Tabs';
import { ToastStack, type ToastItem } from '@/components/Toast';
import { Toggle } from '@/components/Toggle';
import { Tooltip } from '@/components/Tooltip';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

interface SampleRow {
  id: string;
  instrument: string;
  capacity: string;
  chain: string;
  status: 'Active' | 'Pending';
}

const SAMPLE_ROWS: readonly SampleRow[] = [
  {
    id: 'CRN-01',
    instrument: 'Hydro Credit Lot',
    capacity: '125.0 MWh',
    chain: 'Ethereum',
    status: 'Active',
  },
  {
    id: 'CRN-02',
    instrument: 'Grid Battery Window',
    capacity: '480.0 kWh',
    chain: 'Solana',
    status: 'Active',
  },
  {
    id: 'CRN-03',
    instrument: 'Yield Compute Budget',
    capacity: '2,400 CU',
    chain: 'Cosmos',
    status: 'Pending',
  },
];

const COLUMNS: readonly TableColumn<SampleRow>[] = [
  { key: 'id', header: 'ID', render: (r) => <span className="type-mono text-gold">{r.id}</span> },
  { key: 'instrument', header: 'Instrument', render: (r) => r.instrument },
  {
    key: 'capacity',
    header: 'Allocation',
    align: 'right',
    render: (r) => <span className="type-mono">{r.capacity}</span>,
  },
  { key: 'chain', header: 'Mainnet', render: (r) => r.chain },
  {
    key: 'status',
    header: 'State',
    render: (r) => (
      <Chip tone={r.status === 'Active' ? 'ok' : 'warn'} dot>
        {r.status}
      </Chip>
    ),
  },
];

const COLOR_SWATCHES = [
  { name: '--stage', hex: '#0e0904', cls: 'bg-stage' },
  { name: '--stage-deep', hex: '#080502', cls: 'bg-stage-deep' },
  { name: '--surface', hex: '#151210', cls: 'bg-surface' },
  { name: '--surface-2', hex: '#1b1713', cls: 'bg-surface-2' },
  { name: '--surface-3', hex: '#221c16', cls: 'bg-surface-3' },
  { name: '--charcoal', hex: '#1a1816', cls: 'bg-charcoal' },
  { name: '--gold-hi', hex: '#f7e6c4', cls: 'bg-gold-hi' },
  { name: '--gold', hex: '#e7bd64', cls: 'bg-gold' },
  { name: '--bronze', hex: '#a56e36', cls: 'bg-bronze' },
  { name: '--bronze-deep', hex: '#6e4723', cls: 'bg-bronze-deep' },
  { name: '--text', hex: '#f5f4f7', cls: 'bg-ink' },
  { name: '--ok', hex: '#7fd1a0', cls: 'bg-status-ok' },
  { name: '--warn', hex: '#e7a64a', cls: 'bg-status-warn' },
  { name: '--danger', hex: '#e0685a', cls: 'bg-status-danger' },
] as const;

export function Styleguide() {
  useDocumentTitle('Styleguide');

  const [inputVal, setInputVal] = useState('0.05');
  const [selectVal, setSelectVal] = useState('ethereum');
  const [sliderVal, setSliderVal] = useState(64);
  const [toggleVal, setToggleVal] = useState(true);
  const [segmentVal, setSegmentVal] = useState<'buy' | 'sell' | 'rent'>('buy');
  const [tabVal, setTabVal] = useState<'credits' | 'storage' | 'compute'>('credits');
  const [modalOpen, setModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [toasts, setToasts] = useState<ToastItem[]>([
    { id: 't1', message: 'Mainnet settlement guard active — 0.05 ETH cap.', tone: 'ok' },
  ]);

  return (
    <div className="coren-stage-bg min-h-screen text-ink">
      <Nav />
      <main className="mx-auto max-w-6xl space-y-16 px-6 pb-32 pt-28">
        <header className="space-y-4 border-b border-line pb-10">
          <Eyebrow>Design System Reference</Eyebrow>
          <h1 className="type-h1">Coren Tokens & Primitives</h1>
          <p className="type-body">
            Temporary specification view verifying typography, surface hierarchy, interactive
            states, and WCAG AA contrast across every primitive on #0e0904.
          </p>
        </header>

        {/* Brand & Logo */}
        <section className="space-y-6">
          <Eyebrow>01 · Brand Mark & Metal Sweep</Eyebrow>
          <div className="surface-card flex flex-wrap items-center gap-12 rounded-lg p-8">
            <Logo size="nav" />
            <Logo size="hero" />
            <Logo size="footer" />
            <div className="metal rounded-md border border-line bg-surface-2 px-4 py-3 text-xs font-medium text-ink">
              Active sidebar .metal surface
            </div>
          </div>
        </section>

        {/* Colour Tokens */}
        <section className="space-y-6">
          <Eyebrow>02 · Colour Palette</Eyebrow>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-7">
            {COLOR_SWATCHES.map((sw) => (
              <div key={sw.name} className="surface-card rounded-md p-3">
                <div className={`h-12 w-full rounded-sm border border-line ${sw.cls}`} />
                <p className="mt-2.5 text-xs font-medium text-ink">{sw.name}</p>
                <p className="type-mono text-[11px] text-ink-faint">{sw.hex}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Typography */}
        <section className="space-y-6">
          <Eyebrow>03 · Typography Scale (--u)</Eyebrow>
          <div className="surface-card space-y-6 rounded-lg p-8">
            <div className="space-y-1">
              <span className="type-mono text-[11px] text-ink-faint">H1 · 50u · -0.022em</span>
              <p className="type-h1">Clean energy settled on mainnet.</p>
            </div>
            <div className="space-y-1">
              <span className="type-mono text-[11px] text-ink-faint">H2-B · 38u · -0.022em</span>
              <p className="type-h2-b">Three instruments under one settlement rail.</p>
            </div>
            <div className="space-y-1">
              <span className="type-mono text-[11px] text-ink-faint">H2-C · 34u · -0.022em</span>
              <p className="type-h2-c">Realized yield to compute allocation.</p>
            </div>
            <div className="space-y-1">
              <span className="type-mono text-[11px] text-ink-faint">Body · 15u · 430u max</span>
              <p className="type-body">
                Acquire retired or tradeable renewable credits, lease battery dispatch windows, and
                route a facility’s realized generation yield—without hype.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-8 border-t border-line pt-4">
              <span className="type-mono text-sm text-ink">
                0x71C...9A4F · 142.85 MWh → 2,400 CU
              </span>
              <Scramble lines={['MAINNET · COSMOSHUB-4']} className="text-xs text-gold" />
            </div>
          </div>
        </section>

        {/* Buttons & Chips */}
        <section className="space-y-6">
          <Eyebrow>04 · Buttons & Chips</Eyebrow>
          <div className="surface-card space-y-6 rounded-lg p-8">
            <div className="flex flex-wrap items-center gap-4">
              <Button variant="primary">Primary Action</Button>
              <Button variant="primary" loading>
                Primary Loading
              </Button>
              <Button variant="primary" disabled>
                Primary Disabled
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Button variant="secondary">Secondary Pill</Button>
              <Button variant="secondary" loading>
                Secondary Loading
              </Button>
              <Button variant="secondary" disabled>
                Secondary Disabled
              </Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="icon" aria-label="Add item">
                <PlusIcon size={16} />
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
              <Chip tone="neutral">Neutral</Chip>
              <Chip tone="gold" dot>
                Gold Active
              </Chip>
              <Chip tone="ok" dot>
                Settled
              </Chip>
              <Chip tone="warn" dot>
                Capped
              </Chip>
              <Chip tone="danger" dot>
                Blocked
              </Chip>
            </div>
          </div>
        </section>

        {/* Form Controls */}
        <section className="space-y-6">
          <Eyebrow>05 · Inputs, Controls & Navigation</Eyebrow>
          <div className="surface-card grid gap-6 rounded-lg p-8 md:grid-cols-2">
            <Input
              label="Spend Allocation (ETH)"
              value={inputVal}
              onChange={(e) => {
                setInputVal(e.target.value);
              }}
              hint="Per-transaction mainnet cap: 0.05 ETH"
            />
            <Input
              label="Error Validation State"
              value="0.18"
              readOnly
              error="Amount exceeds safety cap (0.05 ETH)."
            />
            <Select
              label="Settlement Network"
              value={selectVal}
              onChange={(e) => {
                setSelectVal(e.target.value);
              }}
              options={[
                { value: 'ethereum', label: 'Ethereum Mainnet (1)' },
                { value: 'solana', label: 'Solana Mainnet-Beta' },
                { value: 'cosmos', label: 'Cosmos Hub (cosmoshub-4)' },
              ]}
            />
            <Slider
              label="Storage Dispatch Window"
              value={sliderVal}
              min={1}
              max={168}
              unit="hrs"
              onChange={setSliderVal}
            />
            <div className="flex flex-wrap items-center gap-6">
              <Toggle
                checked={toggleVal}
                onChange={setToggleVal}
                label="Auto-route yield to compute"
              />
              <Toggle checked={false} onChange={() => undefined} disabled label="Disabled switch" />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <SegmentedControl
                ariaLabel="Asset mode"
                value={segmentVal}
                onChange={setSegmentVal}
                options={[
                  { value: 'buy', label: 'Buy' },
                  { value: 'sell', label: 'Sell' },
                  { value: 'rent', label: 'Rent' },
                ]}
              />
            </div>
            <div className="md:col-span-2">
              <Tabs
                ariaLabel="Instrument categories"
                activeId={tabVal}
                onChange={setTabVal}
                tabs={[
                  { id: 'credits', label: 'Energy Credits' },
                  { id: 'storage', label: 'Storage Capacity' },
                  { id: 'compute', label: 'Compute Budgets' },
                ]}
              />
            </div>
          </div>
        </section>

        {/* Overlays, Table & Feedback */}
        <section className="space-y-6">
          <Eyebrow>06 · Overlays, Skeleton & Table</Eyebrow>
          <div className="space-y-6">
            <div className="surface-card flex flex-wrap items-center gap-4 rounded-lg p-6">
              <Tooltip label="Tooltip appears after 250ms">
                <Button variant="secondary">Hover / Focus Tooltip</Button>
              </Tooltip>

              <Popover
                trigger={
                  <span className="inline-flex h-[calc(44*var(--u))] items-center rounded-pill border border-line-strong bg-surface-2 px-5 text-xs font-semibold uppercase tracking-[0.09em] text-ink">
                    Open Popover
                  </span>
                }
              >
                <p className="text-xs font-medium text-ink">Settlement Guard</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Mainnet-only enforcement verified prior to signature.
                </p>
              </Popover>

              <Button
                variant="secondary"
                onClick={() => {
                  setModalOpen(true);
                }}
              >
                Open Modal
              </Button>

              <Button
                variant="ghost"
                onClick={() => {
                  setToasts((prev) => [
                    ...prev.slice(-2),
                    {
                      id: String(Date.now()),
                      message: `Toast queued at ${new Date().toLocaleTimeString()}`,
                      tone: 'info',
                    },
                  ]);
                }}
              >
                Push Toast
              </Button>
            </div>

            <div className="surface-card space-y-3 rounded-lg p-6">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-2/3" />
            </div>

            <Table columns={COLUMNS} rows={SAMPLE_ROWS} rowKey={(r) => r.id} />

            <div className="flex justify-end">
              <Pagination page={page} totalPages={4} onPageChange={setPage} />
            </div>
          </div>
        </section>

        {/* Icon Grid */}
        <section className="space-y-6">
          <Eyebrow>07 · Custom 1.5px SVG Icon Set ({ICON_SET.length})</Eyebrow>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 md:grid-cols-9">
            {ICON_SET.map(({ name, Component }) => (
              <div
                key={name}
                className="surface-card flex flex-col items-center justify-center gap-2 rounded-md p-4 text-ink"
              >
                <Component size={20} />
                <span className="type-mono text-[10px] text-ink-muted">{name}</span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Modal
        open={modalOpen}
        title="Confirm Mainnet Allocation"
        onClose={() => {
          setModalOpen(false);
        }}
      >
        <p className="text-xs leading-relaxed text-ink-muted">
          Focus is trapped inside this modal dialog, background scrolling is locked, and pressing
          Escape restores focus to the trigger control.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button
            variant="ghost"
            onClick={() => {
              setModalOpen(false);
            }}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setModalOpen(false);
            }}
          >
            Acknowledge
          </Button>
        </div>
      </Modal>

      <ToastStack
        items={toasts}
        onDismiss={(id) => {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }}
      />
    </div>
  );
}

export default Styleguide;
