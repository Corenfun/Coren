import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Eyebrow } from '@/components/Eyebrow';
import { Scramble, type ScrambleHandle } from '@/components/Scramble';
import { SITE } from '@/config/site';

export interface HeroHandle {
  container: HTMLElement | null;
  eyebrowScramble: ScrambleHandle | null;
  titleScramble: ScrambleHandle | null;
  primaryWrap: HTMLDivElement | null;
  paragraph: HTMLParagraphElement | null;
  secondaryWrap: HTMLDivElement | null;
  scrollHint: HTMLDivElement | null;
}

export interface HeroProps {
  fallbackStacked?: boolean;
}

export const Hero = forwardRef<HeroHandle, HeroProps>(function Hero(
  { fallbackStacked = false },
  ref,
) {
  const containerRef = useRef<HTMLElement | null>(null);
  const eyebrowRef = useRef<ScrambleHandle | null>(null);
  const titleRef = useRef<ScrambleHandle | null>(null);
  const primaryWrapRef = useRef<HTMLDivElement | null>(null);
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);
  const secondaryWrapRef = useRef<HTMLDivElement | null>(null);
  const scrollHintRef = useRef<HTMLDivElement | null>(null);

  useImperativeHandle(ref, () => ({
    get container() {
      return containerRef.current;
    },
    get eyebrowScramble() {
      return eyebrowRef.current;
    },
    get titleScramble() {
      return titleRef.current;
    },
    get primaryWrap() {
      return primaryWrapRef.current;
    },
    get paragraph() {
      return paragraphRef.current;
    },
    get secondaryWrap() {
      return secondaryWrapRef.current;
    },
    get scrollHint() {
      return scrollHintRef.current;
    },
  }));

  if (fallbackStacked) {
    return (
      <section
        aria-label={SITE.hero.titleLines.join(' ')}
        className="px-[22px] pb-16 pt-28 md:px-[calc(71*var(--u))]"
      >
        <Eyebrow>
          <Scramble ref={eyebrowRef} lines={[SITE.hero.eyebrow]} seed={101} />
        </Eyebrow>
        <Scramble
          ref={titleRef}
          as="h1"
          lines={SITE.hero.titleLines}
          seed={202}
          goldWords={['Clean', 'Energy']}
          className="type-h1 mt-4"
        />
        <p ref={paragraphRef} className="type-body mt-5">
          {SITE.hero.subtitle}
        </p>
        <div className="mt-7 flex flex-col gap-[10px] sm:flex-row sm:items-center sm:gap-[calc(12*var(--u))]">
          <Link to="/market" className="focus-ring rounded-pill">
            <Button variant="primary" className="w-full sm:w-auto">
              {SITE.hero.primaryCta}
            </Button>
          </Link>
          <Link to="/market" className="focus-ring rounded-pill">
            <Button variant="secondary" className="w-full sm:w-auto">
              {SITE.hero.secondaryCta}
            </Button>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <section
        ref={containerRef}
        aria-label={SITE.hero.titleLines.join(' ')}
        className="fixed inset-x-[22px] bottom-[12vh] z-10 will-change-transform min-[821px]:[@media(min-aspect-ratio:1/1)]:inset-x-auto min-[821px]:[@media(min-aspect-ratio:1/1)]:bottom-auto min-[821px]:[@media(min-aspect-ratio:1/1)]:left-[calc(71*var(--u))] min-[821px]:[@media(min-aspect-ratio:1/1)]:top-[calc(50%-185*var(--u))] min-[821px]:[@media(min-aspect-ratio:1/1)]:-translate-y-1/2"
      >
        <Eyebrow>
          <Scramble ref={eyebrowRef} lines={[SITE.hero.eyebrow]} seed={101} />
        </Eyebrow>
        <Scramble
          ref={titleRef}
          as="h1"
          lines={SITE.hero.titleLines}
          seed={202}
          goldWords={['Clean', 'Energy']}
          className="type-h1 mt-4"
        />
        <p ref={paragraphRef} className="type-body mt-5">
          {SITE.hero.subtitle}
        </p>

        <div
          className="mt-7 flex flex-col gap-[10px] min-[821px]:[@media(min-aspect-ratio:1/1)]:flex-row min-[821px]:[@media(min-aspect-ratio:1/1)]:items-center"
          style={{ columnGap: 'calc(12 * var(--u))' }}
        >
          <div ref={primaryWrapRef} className="will-change-[clip-path]">
            <Link to="/market" className="focus-ring block rounded-pill">
              <Button
                variant="primary"
                className="w-full min-[821px]:[@media(min-aspect-ratio:1/1)]:w-auto"
              >
                {SITE.hero.primaryCta}
              </Button>
            </Link>
          </div>
          <div ref={secondaryWrapRef}>
            <Link to="/market" className="focus-ring block rounded-pill">
              <Button
                variant="secondary"
                className="w-full min-[821px]:[@media(min-aspect-ratio:1/1)]:w-auto"
              >
                {SITE.hero.secondaryCta}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom-left scroll hint */}
      <div
        ref={scrollHintRef}
        aria-hidden="true"
        className="pointer-events-none fixed bottom-6 left-[22px] z-10 hidden items-center gap-3 min-[821px]:[@media(min-aspect-ratio:1/1)]:flex min-[821px]:[@media(min-aspect-ratio:1/1)]:bottom-[calc(36*var(--u))] min-[821px]:[@media(min-aspect-ratio:1/1)]:left-[calc(71*var(--u))]"
      >
        <div
          className="relative w-px overflow-hidden bg-line"
          style={{ height: 'calc(28 * var(--u))' }}
        >
          <span className="coren-scroll-dot absolute left-1/2 top-0 h-1 w-1 -translate-x-1/2 rounded-full bg-gold" />
        </div>
        <span
          className="font-mono uppercase tracking-[0.24em] text-ink-faint"
          style={{ fontSize: 'calc(10 * var(--u))' }}
        >
          {SITE.hero.scrollHint}
        </span>
      </div>
    </>
  );
});
