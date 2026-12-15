import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Eyebrow } from '@/components/Eyebrow';
import { Scramble, type ScrambleHandle } from '@/components/Scramble';
import { SITE } from '@/config/site';

export interface SectionCHandle {
  container: HTMLElement | null;
  eyebrowScramble: ScrambleHandle | null;
  headingScramble: ScrambleHandle | null;
}

export interface SectionCProps {
  fallbackStacked?: boolean;
}

export const SectionC = forwardRef<SectionCHandle, SectionCProps>(function SectionC(
  { fallbackStacked = false },
  ref,
) {
  const containerRef = useRef<HTMLElement | null>(null);
  const eyebrowRef = useRef<ScrambleHandle | null>(null);
  const headingRef = useRef<ScrambleHandle | null>(null);

  useImperativeHandle(ref, () => ({
    get container() {
      return containerRef.current;
    },
    get eyebrowScramble() {
      return eyebrowRef.current;
    },
    get headingScramble() {
      return headingRef.current;
    },
  }));

  if (fallbackStacked) {
    return (
      <section
        aria-label={SITE.sectionC.headingLines.join(' ')}
        className="px-[22px] py-16 text-center"
      >
        <div className="flex justify-center">
          <Eyebrow>
            <Scramble ref={eyebrowRef} lines={[SITE.sectionC.eyebrow]} seed={505} />
          </Eyebrow>
        </div>
        <Scramble
          ref={headingRef}
          as="h2"
          lines={SITE.sectionC.headingLines}
          seed={606}
          goldWords={['Home']}
          className="type-h2-c mt-4"
        />
      </section>
    );
  }

  return (
    <section
      ref={containerRef}
      aria-label={SITE.sectionC.headingLines.join(' ')}
      style={{ opacity: 0, pointerEvents: 'none' }}
      className="fixed inset-x-[22px] bottom-[16vh] z-10 flex flex-col items-center text-center will-change-transform min-[821px]:[@media(min-aspect-ratio:1/1)]:inset-x-0 min-[821px]:[@media(min-aspect-ratio:1/1)]:bottom-auto min-[821px]:[@media(min-aspect-ratio:1/1)]:top-[calc(50%+168*var(--u))] min-[821px]:[@media(min-aspect-ratio:1/1)]:-translate-y-1/2"
    >
      <Eyebrow>
        <Scramble ref={eyebrowRef} lines={[SITE.sectionC.eyebrow]} seed={505} />
      </Eyebrow>
      <Scramble
        ref={headingRef}
        as="h2"
        lines={SITE.sectionC.headingLines}
        seed={606}
        goldWords={['Home']}
        className="type-h2-c mt-4"
      />
    </section>
  );
});
