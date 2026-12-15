import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckIcon, CopyIcon, ExternalLinkIcon, PlusIcon, XIcon } from '@/components/Icons';
import { Logo } from '@/components/Logo';
import { Popover } from '@/components/Popover';
import { Scramble } from '@/components/Scramble';
import { SocialLinks } from '@/components/SocialLinks';
import { CHAINS, getExplorerAddressUrl } from '@/config/chains';
import { SITE } from '@/config/site';
import { truncateAddress } from '@/lib/format';
import { readPersistedSession, useWalletStore } from '@/wallet/store';

export interface NavHandle {
  setIntroProgress: (elapsedSec: number, skip: boolean) => void;
}

export interface NavProps {
  onOpenConnect?: () => void;
  connectedLabel?: string | null;
  enableIntroFade?: boolean;
}

const NAV_STAGGER_OFFSETS = [0.067, 0.097, 0.127, 0.157, 0.187, 0.217] as const;
const NAV_FADE_SPAN = 0.063;
const NAV_PILL_CLASS =
  'focus-ring inline-flex h-10 items-center gap-2 rounded-pill border border-[rgba(231,189,100,0.18)] bg-[rgba(40,36,32,0.82)] px-4 text-xs font-semibold uppercase tracking-[0.09em] text-ink transition-[border-color,transform] duration-std ease-coren-out hover:border-[rgba(231,189,100,0.4)] active:scale-[0.98] min-[821px]:[@media(min-aspect-ratio:1/1)]:h-[calc(40*var(--u))] min-[821px]:[@media(min-aspect-ratio:1/1)]:text-[calc(12*var(--u))]';
let silentReconnectAttempted = false;

export const Nav = forwardRef<NavHandle, NavProps>(function Nav(
  { onOpenConnect, connectedLabel = null, enableIntroFade = false },
  ref,
) {
  const location = useLocation();
  const {
    session,
    balance,
    connect,
    disconnect,
    switchNetworkToMainnet,
    refreshBalance,
    openConnectModal,
  } = useWalletStore();

  const [featuresOpen, setFeaturesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hoverTick, setHoverTick] = useState<Record<string, number>>({});
  const dropdownTimerRef = useRef<number | null>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);

  const triggerNavScramble = (id: string) => {
    setHoverTick((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

  const registerItem = (idx: number) => (el: HTMLElement | null) => {
    itemRefs.current[idx] = el;
  };

  useImperativeHandle(ref, () => ({
    setIntroProgress: (elapsedSec: number, skip: boolean) => {
      for (let i = 0; i < NAV_STAGGER_OFFSETS.length; i += 1) {
        const el = itemRefs.current[i];
        if (!el) continue;
        if (skip) {
          el.style.opacity = '1';
          el.style.transform = 'translate3d(0, 0, 0)';
          continue;
        }
        const start = NAV_STAGGER_OFFSETS[i] ?? 0.067;
        const t = Math.min(1, Math.max(0, (elapsedSec - start) / NAV_FADE_SPAN));
        el.style.opacity = t.toFixed(3);
        el.style.transform = `translate3d(0, ${((1 - t) * 4).toFixed(2)}px, 0)`;
      }
    },
  }));

  // Silent reconnect once on load if a previous session was persisted (never opens popups)
  useEffect(() => {
    if (silentReconnectAttempted || session) return;
    silentReconnectAttempted = true;
    const saved = readPersistedSession();
    if (saved) {
      void connect(saved.walletType, true);
    }
  }, [session, connect]);

  // Refresh native balance every 20s while connected
  useEffect(() => {
    if (!session) return;
    const id = window.setInterval(() => {
      void refreshBalance();
    }, 20_000);
    return () => {
      window.clearInterval(id);
    };
  }, [session, refreshBalance]);

  useEffect(() => {
    setFeaturesOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFeaturesOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const openFeatures = () => {
    if (dropdownTimerRef.current !== null) {
      window.clearTimeout(dropdownTimerRef.current);
      dropdownTimerRef.current = null;
    }
    setFeaturesOpen(true);
  };

  const closeFeaturesDelayed = () => {
    if (dropdownTimerRef.current !== null) {
      window.clearTimeout(dropdownTimerRef.current);
    }
    dropdownTimerRef.current = window.setTimeout(() => {
      setFeaturesOpen(false);
    }, 120);
  };

  const handleCopyAddress = async () => {
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (!session || !clipboard) return;
    await clipboard.writeText(session.address);
    setCopied(true);
    window.setTimeout(() => {
      setCopied(false);
    }, 1200);
  };

  const initialOpacity = enableIntroFade ? 0 : 1;
  const activeLabel = session ? truncateAddress(session.address) : connectedLabel;

  return (
    <header className="fixed inset-x-0 top-0 z-30 h-[76px] min-[821px]:[@media(min-aspect-ratio:1/1)]:h-[calc(92*var(--u))]">
      <div className="relative flex h-full w-full items-center">
        {/* Left: Brand Logo at x=71u on desktop, 22px on portrait */}
        <div
          ref={registerItem(0)}
          style={{ opacity: initialOpacity }}
          className="absolute left-[22px] flex items-center min-[821px]:[@media(min-aspect-ratio:1/1)]:left-[calc(71*var(--u))]"
        >
          <Link to="/" className="focus-ring rounded-sm">
            <Logo size="nav" />
          </Link>
        </div>

        {/* Center-Left Desktop Links starting at x=615u, gap 34u */}
        <nav
          aria-label="Primary navigation"
          className="absolute hidden items-center min-[821px]:[@media(min-aspect-ratio:1/1)]:flex"
          style={{
            left: 'calc(615 * var(--u))',
            gap: 'calc(34 * var(--u))',
          }}
        >
          {SITE.nav.map((item, idx) => {
            const active = location.pathname === item.to && item.id !== 'features';
            const slotIdx = idx + 1;

            if (item.id === 'features') {
              return (
                <div
                  key={item.id}
                  ref={registerItem(slotIdx)}
                  style={{ opacity: initialOpacity }}
                  className="relative"
                  onMouseEnter={openFeatures}
                  onMouseLeave={closeFeaturesDelayed}
                  onFocus={openFeatures}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setFeaturesOpen(false);
                    }
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={featuresOpen}
                    aria-haspopup="true"
                    aria-label={item.label}
                    onMouseEnter={() => {
                      triggerNavScramble(item.id);
                    }}
                    onFocus={() => {
                      triggerNavScramble(item.id);
                    }}
                    onClick={() => {
                      setFeaturesOpen((prev) => !prev);
                    }}
                    className="focus-ring nav-link-underline type-nav inline-flex items-center gap-1.5 rounded-sm text-ink/80 transition-colors duration-micro hover:text-ink"
                    data-active={featuresOpen}
                  >
                    <Scramble
                      lines={[item.label]}
                      seed={910 + idx}
                      durationMs={180}
                      trigger={hoverTick[item.id] ?? 0}
                      inline
                    />
                    <PlusIcon
                      size={11}
                      className={`text-gold transition-transform duration-std ease-coren-out ${
                        featuresOpen ? 'rotate-45' : 'rotate-0'
                      }`}
                    />
                  </button>

                  <div
                    role="region"
                    aria-label="Coren features"
                    className={`surface-card absolute left-0 top-full mt-3 w-[300px] p-2 transition-[opacity,transform,visibility] duration-[220ms] ease-coren-out ${
                      featuresOpen
                        ? 'visible translate-y-0 opacity-100'
                        : 'pointer-events-none invisible translate-y-[6px] opacity-0'
                    }`}
                    style={{ borderRadius: 'calc(12 * var(--u))' }}
                  >
                    <ul className="space-y-1">
                      {SITE.featuresDropdown.map((entry) => (
                        <li key={entry.title}>
                          <Link
                            to={entry.to}
                            className="focus-ring block rounded-md px-3 py-2.5 transition-colors duration-micro hover:bg-surface-2"
                          >
                            <p className="text-xs font-semibold uppercase tracking-[0.09em] text-ink">
                              {entry.title}
                            </p>
                            <p className="mt-1 text-xs leading-snug text-ink-muted">
                              {entry.description}
                            </p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            }

            return (
              <div key={item.id} ref={registerItem(slotIdx)} style={{ opacity: initialOpacity }}>
                <Link
                  to={item.to}
                  aria-label={item.label}
                  data-active={active}
                  onMouseEnter={() => {
                    triggerNavScramble(item.id);
                  }}
                  onFocus={() => {
                    triggerNavScramble(item.id);
                  }}
                  className={`focus-ring nav-link-underline type-nav rounded-sm transition-colors duration-micro ${
                    active ? 'text-ink' : 'text-ink/80 hover:text-ink'
                  }`}
                >
                  <Scramble
                    lines={[item.label]}
                    seed={910 + idx}
                    durationMs={180}
                    trigger={hoverTick[item.id] ?? 0}
                    inline
                  />
                </Link>
              </div>
            );
          })}
        </nav>

        {/* Right: Connected wallet menu OR market link / wallet pill + mobile menu */}
        <div
          ref={registerItem(5)}
          style={{ opacity: initialOpacity }}
          className="absolute right-[22px] flex items-center gap-2 min-[821px]:[@media(min-aspect-ratio:1/1)]:right-[calc(71*var(--u))]"
        >
          <SocialLinks className="hidden min-[821px]:[@media(min-aspect-ratio:1/1)]:flex" />
          {session && activeLabel ? (
            <Popover
              align="right"
              trigger={
                <span className="inline-flex h-10 items-center gap-2 rounded-pill border border-[rgba(231,189,100,0.28)] bg-[rgba(40,36,32,0.82)] px-4 text-xs font-semibold uppercase tracking-[0.09em] text-ink transition-colors hover:border-gold min-[821px]:[@media(min-aspect-ratio:1/1)]:h-[calc(40*var(--u))] min-[821px]:[@media(min-aspect-ratio:1/1)]:text-[calc(12*var(--u))]">
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      session.wrongNetwork ? 'bg-status-warn' : 'bg-status-ok'
                    }`}
                  />
                  <span className="type-mono">{activeLabel}</span>
                </span>
              }
            >
              <div className="w-64 space-y-2 text-xs">
                <div className="border-b border-line pb-2">
                  <p className="font-medium text-ink">
                    {session.wrongNetwork
                      ? (session.networkName ?? 'Unsupported Network')
                      : CHAINS[session.chainKey].name}
                  </p>
                  <p className="type-mono mt-0.5 text-[11px] text-gold">
                    {balance?.formatted ?? session.balanceLabel ?? 'Balance synced'}
                  </p>
                </div>

                {session.wrongNetwork ? (
                  <div className="space-y-2 rounded-md border border-[rgba(231,166,74,0.35)] bg-[rgba(231,166,74,0.08)] p-2.5 text-[11px] text-status-warn">
                    {session.walletType === 'metamask' ? (
                      <>
                        <p>
                          You’re on {session.networkName ?? 'another network'}. Switch to Ethereum
                          Mainnet
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            void switchNetworkToMainnet();
                          }}
                          className="focus-ring w-full rounded-sm bg-ink px-2.5 py-1.5 text-center text-[10px] font-semibold uppercase tracking-wider text-ink-on-gold transition-opacity hover:opacity-90"
                        >
                          Switch to Ethereum Mainnet
                        </button>
                      </>
                    ) : (
                      <p>
                        You’re on {session.networkName ?? 'Devnet/Testnet'}. Switch to Solana
                        Mainnet-Beta inside Phantom Settings → Developer Settings.
                      </p>
                    )}
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => {
                    void handleCopyAddress();
                  }}
                  className="focus-ring flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-ink-muted hover:bg-surface-2 hover:text-ink"
                >
                  <span>{copied ? 'Copied' : 'Copy address'}</span>
                  {copied ? (
                    <CheckIcon size={13} className="text-status-ok" />
                  ) : (
                    <CopyIcon size={13} />
                  )}
                </button>

                <a
                  href={getExplorerAddressUrl(session.chainKey, session.address)}
                  target="_blank"
                  rel="noreferrer"
                  className="focus-ring flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-ink-muted hover:bg-surface-2 hover:text-ink"
                >
                  <span>View on explorer</span>
                  <ExternalLinkIcon size={13} />
                </a>

                <button
                  type="button"
                  onClick={onOpenConnect ?? openConnectModal}
                  className="focus-ring flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-ink-muted hover:bg-surface-2 hover:text-ink"
                >
                  <span>Switch wallet</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void disconnect();
                  }}
                  className="focus-ring flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-status-danger hover:bg-surface-2"
                >
                  <span>Disconnect</span>
                </button>
              </div>
            </Popover>
          ) : location.pathname !== '/market' ? (
            <Link to="/market" className={NAV_PILL_CLASS}>
              <span>ENTER THE MARKET</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={onOpenConnect ?? openConnectModal}
              className={NAV_PILL_CLASS}
            >
              <span>SELECT WALLET</span>
            </button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => {
              setMobileMenuOpen((prev) => !prev);
            }}
            className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-pill border border-line bg-[rgba(40,36,32,0.82)] text-ink min-[821px]:[@media(min-aspect-ratio:1/1)]:hidden"
          >
            {mobileMenuOpen ? <XIcon size={16} /> : <PlusIcon size={16} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen ? (
        <nav
          aria-label="Mobile navigation"
          className="surface-card mx-[22px] mt-1 rounded-lg p-3 min-[821px]:[@media(min-aspect-ratio:1/1)]:hidden"
        >
          <ul className="space-y-1">
            {SITE.featuresDropdown.map((entry) => (
              <li key={entry.title}>
                <Link
                  to={entry.to}
                  className="focus-ring block rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-[0.09em] text-ink hover:bg-surface-2"
                >
                  {entry.title}
                </Link>
              </li>
            ))}
          </ul>
          <SocialLinks className="mt-2 flex border-t border-line pt-2" />
        </nav>
      ) : null}
    </header>
  );
});
