import { useCallback, useEffect, useRef, useState } from 'react';
import { Footer } from '@/components/Footer';
import { GlDebugOverlay } from '@/components/GlDebugOverlay';
import { Nav, type NavHandle } from '@/components/Nav';
import { useGlStage } from '@/gl/GlStageContext';
import type { StorySample } from '@/gl/story';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { truncateAddress } from '@/lib/format';
import { IntroController } from '@/lib/intro';
import { clamp } from '@/lib/math';
import { computeTrackHeight, getScrollS, type ScrollState } from '@/lib/scroll';
import { DashboardCard } from '@/sections/DashboardCard';
import { Hero, type HeroHandle } from '@/sections/Hero';
import { SectionB, type SectionBHandle } from '@/sections/SectionB';
import { SectionC, type SectionCHandle } from '@/sections/SectionC';
import { useWalletStore } from '@/wallet/store';

const RELOAD_SCROLL_KEY = 'coren.landing.scrollY';

function getReloadScrollY(): number {
  if (typeof window === 'undefined' || typeof performance === 'undefined') return 0;
  try {
    const entries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (entries[0]?.type !== 'reload') return 0;
    const raw = window.sessionStorage.getItem(RELOAD_SCROLL_KEY);
    const val = raw ? Number(raw) : 0;
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function Landing() {
  useDocumentTitle();
  const reducedMotionHook = useReducedMotion();
  const { engine, glSupported, attachStory } = useGlStage();

  const trackRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<NavHandle | null>(null);
  const heroRef = useRef<HeroHandle | null>(null);
  const sectionBRef = useRef<SectionBHandle | null>(null);
  const sectionCRef = useRef<SectionCHandle | null>(null);
  const dashboardRef = useRef<HTMLDivElement | null>(null);

  // Skip load intro if page loads mid-scroll or under prefers-reduced-motion
  const reloadScrollYRef = useRef<number | null>(null);
  if (reloadScrollYRef.current === null) {
    reloadScrollYRef.current = getReloadScrollY();
  }
  const introRef = useRef<IntroController | null>(null);
  if (introRef.current === null) {
    const initialS = getScrollS();
    const skipIntro = initialS > 0.01 || reloadScrollYRef.current > 2 || reducedMotionHook;
    introRef.current = new IntroController(skipIntro);
  }

  const sectionBActiveRef = useRef(false);
  const sectionBEnterTimeRef = useRef(0);
  const sectionCActiveRef = useRef(false);
  const dashboardRevealedRef = useRef(!glSupported);
  const [dashboardRevealed, setDashboardRevealed] = useState(!glSupported);

  const { session, openConnectModal } = useWalletStore();

  const applyFrame = useCallback(
    (sample: StorySample, scrollState: ScrollState, reducedMotion: boolean) => {
      const intro = introRef.current;
      const elapsed = scrollState.time;

      if (intro) {
        const introState = intro.step(elapsed);
        navRef.current?.setIntroProgress(elapsed, introState.skipped);

        const hero = heroRef.current;
        if (hero) {
          if (introState.skipped) {
            hero.eyebrowScramble?.complete();
            hero.titleScramble?.complete();
          } else {
            if (introState.shouldTriggerScramble) {
              hero.eyebrowScramble?.start(elapsed);
              hero.titleScramble?.start(elapsed);
            }
            hero.eyebrowScramble?.tick(elapsed, reducedMotion);
            hero.titleScramble?.tick(elapsed, reducedMotion);
          }

          if (hero.primaryWrap) {
            hero.primaryWrap.style.clipPath = `inset(0 ${introState.primaryInsetRightPct.toFixed(2)}% 0 0)`;
          }
          if (hero.paragraph) {
            hero.paragraph.style.opacity = introState.paragraphOpacity.toFixed(3);
          }
          if (hero.secondaryWrap) {
            hero.secondaryWrap.style.opacity = introState.secondaryOpacity.toFixed(3);
          }
        }
      }

      // Hero scroll exit (tau 3.6 -> 3.95) & scroll hint fade (sSm > 0.3)
      const hero = heroRef.current;
      if (hero?.container) {
        const op = 1 - sample.domHeroSlide;
        hero.container.style.opacity = op.toFixed(4);
        hero.container.style.transform = `translate3d(0, ${(-75 * sample.domHeroSlide).toFixed(3)}vh, 0)`;
        hero.container.style.pointerEvents = op > 0.05 ? 'auto' : 'none';
      }
      if (hero?.scrollHint) {
        const hintOp = 1 - clamp((scrollState.sSm - 0.1) / 0.25, 0, 1);
        hero.scrollHint.style.opacity = hintOp.toFixed(3);
      }

      // Section B (enters tau 4.8, replays scramble on re-entry, exits tau 7.0-7.9)
      const secB = sectionBRef.current;
      const isBVisible = sample.tau >= 4.8 && sample.tau <= 8.1;
      if (isBVisible && !sectionBActiveRef.current) {
        sectionBActiveRef.current = true;
        sectionBEnterTimeRef.current = elapsed;
        if (reducedMotion) {
          secB?.eyebrowScramble?.complete();
          secB?.headingScramble?.complete();
        } else {
          secB?.eyebrowScramble?.start(elapsed);
          secB?.headingScramble?.start(elapsed);
        }
      } else if (!isBVisible && sectionBActiveRef.current) {
        sectionBActiveRef.current = false;
      }

      if (secB) {
        secB.eyebrowScramble?.tick(elapsed, reducedMotion);
        secB.headingScramble?.tick(elapsed, reducedMotion);
        if (secB.paragraph) {
          const pFade = reducedMotion
            ? 1
            : clamp((elapsed - sectionBEnterTimeRef.current) / 0.35, 0, 1);
          secB.paragraph.style.opacity = pFade.toFixed(3);
        }
        if (secB.container) {
          const op = sample.domSectionBIn * (1 - sample.domSectionBOut);
          const yVh = (1 - sample.domSectionBIn) * 8 - sample.domSectionBOut * 65;
          secB.container.style.opacity = op.toFixed(4);
          secB.container.style.transform = `translate3d(0, ${yVh.toFixed(3)}vh, 0)`;
          secB.container.style.pointerEvents = op > 0.05 ? 'auto' : 'none';
        }
      }

      // Section C (enters tau 14.0, replays scramble on re-entry, exits tau 15.75-16.45)
      const secC = sectionCRef.current;
      const isCVisible = sample.tau >= 14.0 && sample.tau <= 16.6;
      if (isCVisible && !sectionCActiveRef.current) {
        sectionCActiveRef.current = true;
        if (reducedMotion) {
          secC?.eyebrowScramble?.complete();
          secC?.headingScramble?.complete();
        } else {
          secC?.eyebrowScramble?.start(elapsed);
          secC?.headingScramble?.start(elapsed);
        }
      } else if (!isCVisible && sectionCActiveRef.current) {
        sectionCActiveRef.current = false;
      }

      if (secC) {
        secC.eyebrowScramble?.tick(elapsed, reducedMotion);
        secC.headingScramble?.tick(elapsed, reducedMotion);
        if (secC.container) {
          const op = sample.domSectionCIn * (1 - sample.domSectionCOut);
          const yVh = (1 - sample.domSectionCIn) * 8 - sample.domSectionCOut * 65;
          secC.container.style.opacity = op.toFixed(4);
          secC.container.style.transform = `translate3d(0, ${yVh.toFixed(3)}vh, 0)`;
          secC.container.style.pointerEvents = op > 0.05 ? 'auto' : 'none';
        }
      }

      // Dashboard slot (beat 12: tau 19.3 -> 22.6; captures pointer events only when opacity > 0.9)
      const dashEl = dashboardRef.current;
      if (dashEl) {
        const p = sample.domDashboard;
        const op = clamp(p / 0.35, 0, 1);
        const yVh = (1 - p) * 62;
        const tiltDeg = (1 - p) * 48;
        dashEl.style.opacity = op.toFixed(4);
        dashEl.style.transform = `translate3d(0, ${yVh.toFixed(3)}vh, 0) rotateX(${tiltDeg.toFixed(3)}deg)`;
        dashEl.style.pointerEvents = op > 0.9 ? 'auto' : 'none';
        if (op > 0.45 && !dashboardRevealedRef.current) {
          dashboardRevealedRef.current = true;
          setDashboardRevealed(true);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!engine) return;
    return attachStory(trackRef.current, applyFrame);
  }, [engine, attachStory, applyFrame]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = reloadScrollYRef.current ?? 0;
    if (saved > 2 && window.scrollY < 2) {
      window.scrollTo(0, saved);
    }
    const saveScroll = () => {
      try {
        window.sessionStorage.setItem(RELOAD_SCROLL_KEY, String(Math.round(window.scrollY)));
      } catch {
        // Ignore restricted storage contexts
      }
    };
    window.addEventListener('scroll', saveScroll, { passive: true });
    window.addEventListener('pagehide', saveScroll);
    return () => {
      window.removeEventListener('scroll', saveScroll);
      window.removeEventListener('pagehide', saveScroll);
    };
  }, []);

  useEffect(() => {
    if (!glSupported && !dashboardRevealedRef.current) {
      dashboardRevealedRef.current = true;
      setDashboardRevealed(true);
    }
  }, [glSupported]);

  const handleSkipStory = () => {
    const maxScroll = Math.max(0, computeTrackHeight(window.innerHeight) - window.innerHeight);
    window.scrollTo({ top: maxScroll, behavior: reducedMotionHook ? 'auto' : 'smooth' });
    dashboardRef.current?.focus();
  };

  const skipIntro = introRef.current.isSkipped();

  return (
    <div className="min-h-screen text-ink">
      {/* Keyboard accessibility skip link jumping directly to dashboard end-state */}
      <a
        href="#dashboard-slot"
        onClick={(e) => {
          e.preventDefault();
          handleSkipStory();
        }}
        className="focus-ring sr-only fixed left-4 top-4 z-50 rounded-pill border border-gold bg-surface px-4 py-2 text-xs font-semibold uppercase tracking-[0.09em] text-ink focus:not-sr-only"
      >
        Skip story
      </a>

      {/* Real document scroll length (18*K + innerHeight), sized synchronously so reload restores scrollY */}
      <div
        ref={trackRef}
        id="track"
        aria-hidden="true"
        className={glSupported ? 'w-full' : 'hidden'}
        style={
          glSupported && typeof window !== 'undefined'
            ? { height: `${String(Math.round(computeTrackHeight(window.innerHeight)))}px` }
            : undefined
        }
      />

      {/* Stage overlay above persistent WebGL2 canvas, or stacked flow fallback if WebGL2 unavailable */}
      <div
        id="stage"
        className={
          glSupported
            ? 'pointer-events-none fixed inset-0 z-10 overflow-hidden bg-transparent'
            : 'relative z-10 min-h-screen overflow-y-auto bg-stage'
        }
      >
        <div className="pointer-events-auto">
          <Nav
            ref={navRef}
            onOpenConnect={openConnectModal}
            connectedLabel={session ? truncateAddress(session.address) : null}
            enableIntroFade={glSupported && !skipIntro}
          />
        </div>

        <main className="min-h-screen w-full">
          <Hero ref={heroRef} fallbackStacked={!glSupported} />
          <SectionB ref={sectionBRef} fallbackStacked={!glSupported} />
          <SectionC ref={sectionCRef} fallbackStacked={!glSupported} />

          <div
            className={
              glSupported
                ? 'pointer-events-none fixed inset-x-0 bottom-3 z-10 flex justify-center min-[600px]:bottom-auto min-[600px]:top-[calc(104*var(--u))]'
                : 'px-[22px] pb-12 pt-8'
            }
            style={
              glSupported
                ? {
                    perspective: 'calc(1400 * var(--u))',
                  }
                : undefined
            }
          >
            <div
              ref={dashboardRef}
              id="dashboard-slot"
              tabIndex={-1}
              aria-label="Coren Workspace Dashboard"
              className={
                glSupported
                  ? 'pointer-events-none max-h-[calc(100vh-88px)] overflow-y-auto opacity-0 min-[600px]:max-h-[calc(100vh-116*var(--u))]'
                  : 'mx-auto max-w-[min(calc(1262*var(--u)),calc(100vw-44px))]'
              }
            >
              <DashboardCard revealed={dashboardRevealed} />
              {glSupported ? (
                <div className="mx-auto w-[calc(100vw-32px)] min-[600px]:w-[min(calc(720*var(--u)),calc(100vw-44px))] min-[821px]:[@media(min-aspect-ratio:1/1)]:w-[min(calc(1262*var(--u)),calc(100vw-44px))]">
                  <Footer embedded />
                </div>
              ) : null}
            </div>
          </div>
        </main>

        {!glSupported ? <Footer /> : null}
      </div>

      <GlDebugOverlay engine={engine} glSupported={glSupported} />
    </div>
  );
}
