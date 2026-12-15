import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Eyebrow } from '@/components/Eyebrow';
import { Scramble, type ScrambleHandle } from '@/components/Scramble';
import { SITE } from '@/config/site';

export interface SectionBHandle {
  container: HTMLElement | null;
  eyebrowScramble: ScrambleHandle | null;
  headingScramble: ScrambleHandle | null;
  paragraph: HTMLParagraphElement | null;
}

export interface SectionBProps {
  fallbackStacked?: boolean;
}

export const SectionB = forwardRef<SectionBHandle, SectionBProps>(function SectionB(
  { fallbackStacked = false },
  ref,
) {
  const containerRef = useRef<HTMLElement | null>(null);
  const eyebrowRef = useRef<ScrambleHandle | null>(null);
  const headingRef = useRef<ScrambleHandle | null>(null);
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);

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
    get paragraph() {
      return paragraphRef.current;
    },
  }));

  if (fallbackStacked) {
    return (
      <section
        aria-label={SITE.sectionB.headingLines.join(' ')}
        className="px-[22px] py-16 md:px-[calc(71*var(--u))]"
      >
        <Eyebrow>
          <Scramble ref={eyebrowRef} lines={[SITE.sectionB.eyebrow]} seed={303} />
        </Eyebrow>
        <Scramble
          ref={headingRef}
          as="h2"
          lines={SITE.sectionB.headingLines}
          seed={404}
          goldWords={['Workspace.']}
          className="type-h2-b mt-4"
        />
        <p ref={paragraphRef} className="type-body mt-4">
          {SITE.sectionB.body}
        </p>
      </section>
    );
  }

  return (
    <section
      ref={containerRef}
      aria-label={SITE.sectionB.headingLines.join(' ')}
      style={{ opacity: 0, pointerEvents: 'none' }}
      className="fixed inset-x-[22px] bottom-[12vh] z-10 will-change-transform min-[821px]:[@media(min-aspect-ratio:1/1)]:inset-x-auto min-[821px]:[@media(min-aspect-ratio:1/1)]:bottom-auto min-[821px]:[@media(min-aspect-ratio:1/1)]:left-[calc(71*var(--u))] min-[821px]:[@media(min-aspect-ratio:1/1)]:top-[calc(50%+66*var(--u))] min-[821px]:[@media(min-aspect-ratio:1/1)]:-translate-y-1/2"
    >
      <Eyebrow>
        <Scramble ref={eyebrowRef} lines={[SITE.sectionB.eyebrow]} seed={303} />
      </Eyebrow>
      <Scramble
        ref={headingRef}
        as="h2"
        lines={SITE.sectionB.headingLines}
        seed={404}
        goldWords={['Workspace.']}
        className="type-h2-b mt-4"
      />
      <p ref={paragraphRef} className="type-body mt-4">
        {SITE.sectionB.body}
      </p>
    </section>
  );
});
