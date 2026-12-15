import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { buildScrambleLines, evalScrambleGlyph, type ScrambleGlyphMeta } from '@/lib/scramble';

export interface ScrambleHandle {
  start: (nowSec: number) => void;
  reset: () => void;
  complete: () => void;
  tick: (nowSec: number, reducedMotion: boolean) => void;
  replay: () => void;
}

export interface ScrambleProps {
  lines: readonly string[];
  seed?: number;
  className?: string;
  lineClassName?: string;
  as?: 'h1' | 'h2' | 'span' | 'p';
  ariaLabel?: string;
  /** Optional explicit total scramble window in milliseconds (e.g. 180 for nav link hover). */
  durationMs?: number;
  /** Highlights 1-3 key words using the brand metallic gold gradient. */
  goldWords?: readonly string[];
  /** Runs a self-managed rAF scramble whenever `trigger` increments (>0). */
  trigger?: number;
  /** When true, automatically scrambles once on first mount. */
  playOnMount?: boolean;
  /** Forces single-line inline rendering inside compact elements like nav links. */
  inline?: boolean;
}

interface GlyphSlot {
  meta: ScrambleGlyphMeta;
  el: HTMLSpanElement | null;
}

export const Scramble = forwardRef<ScrambleHandle, ScrambleProps>(function Scramble(
  {
    lines,
    seed = 1337,
    className = '',
    lineClassName = '',
    as = 'span',
    ariaLabel,
    durationMs,
    goldWords,
    trigger = 0,
    playOnMount = false,
    inline = false,
  },
  ref,
) {
  const reducedMotionHook = useReducedMotion();
  const tokenLines = useMemo(
    () => buildScrambleLines(lines, seed, durationMs),
    [lines, seed, durationMs],
  );
  const fullText = useMemo(() => ariaLabel ?? lines.join(' '), [ariaLabel, lines]);
  const goldWordSet = useMemo(() => {
    if (!goldWords || goldWords.length === 0) return null;
    return new Set(goldWords.map((w) => w.toLowerCase()));
  }, [goldWords]);

  const slotsRef = useRef<GlyphSlot[]>([]);
  const startTimeRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const localRafRef = useRef<number | null>(null);

  const registerSlot = (index: number, meta: ScrambleGlyphMeta) => (el: HTMLSpanElement | null) => {
    slotsRef.current[index] = { meta, el };
  };

  const applyElapsed = useCallback((elapsedSec: number, reducedMotion: boolean): boolean => {
    let allDone = true;
    for (const slot of slotsRef.current) {
      if (!slot.el) continue;
      const res = evalScrambleGlyph(slot.meta, elapsedSec, reducedMotion);
      if (slot.el.textContent !== res.char) {
        slot.el.textContent = res.char;
      }
      const nextOp = String(res.opacity);
      if (slot.el.style.opacity !== nextOp) {
        slot.el.style.opacity = nextOp;
      }
      if (!res.resolved) {
        allDone = false;
      }
    }
    if (allDone) {
      completedRef.current = true;
    }
    return allDone;
  }, []);

  const stopLocalRaf = useCallback(() => {
    if (localRafRef.current !== null) {
      cancelAnimationFrame(localRafRef.current);
      localRafRef.current = null;
    }
  }, []);

  const replaySelf = useCallback(() => {
    stopLocalRaf();
    if (reducedMotionHook) {
      completedRef.current = true;
      applyElapsed(999, true);
      return;
    }
    const startSec = performance.now() / 1000;
    startTimeRef.current = startSec;
    completedRef.current = false;
    applyElapsed(0, false);

    const step = (nowMs: number) => {
      applyElapsed(nowMs / 1000 - startSec, false);
      if (!completedRef.current) {
        localRafRef.current = requestAnimationFrame(step);
      } else {
        localRafRef.current = null;
      }
    };
    localRafRef.current = requestAnimationFrame(step);
  }, [applyElapsed, reducedMotionHook, stopLocalRaf]);

  useEffect(() => {
    if (playOnMount) {
      replaySelf();
    }
    return stopLocalRaf;
  }, [playOnMount, replaySelf, stopLocalRaf]);

  useEffect(() => {
    if (trigger > 0) {
      replaySelf();
    }
  }, [trigger, replaySelf]);

  useImperativeHandle(
    ref,
    () => ({
      start: (nowSec: number) => {
        stopLocalRaf();
        startTimeRef.current = nowSec;
        completedRef.current = false;
        applyElapsed(0, false);
      },
      reset: () => {
        stopLocalRaf();
        startTimeRef.current = null;
        completedRef.current = false;
        applyElapsed(-1, false);
      },
      complete: () => {
        stopLocalRaf();
        startTimeRef.current = 0;
        completedRef.current = true;
        applyElapsed(999, true);
      },
      tick: (nowSec: number, reducedMotion: boolean) => {
        if (reducedMotion) {
          if (!completedRef.current) {
            applyElapsed(999, true);
          }
          return;
        }
        if (startTimeRef.current === null || completedRef.current) return;
        applyElapsed(nowSec - startTimeRef.current, false);
      },
      replay: replaySelf,
    }),
    [applyElapsed, replaySelf, stopLocalRaf],
  );

  let flatIndex = 0;
  const content = tokenLines.map((line, lineIdx) => (
    <span
      key={lineIdx}
      aria-hidden="true"
      className={`${inline ? 'inline' : 'block'} ${lineClassName}`}
    >
      {line.words.map((word, wordIdx) => {
        const isSpace = word.length === 1 && word[0]?.char === ' ';
        if (isSpace) {
          return <span key={wordIdx}> </span>;
        }
        const wordText = word
          .map((m) => m.char)
          .join('')
          .toLowerCase();
        const isGoldWord = goldWordSet ? goldWordSet.has(wordText) : false;

        return (
          <span key={wordIdx} className="inline-block whitespace-nowrap">
            {word.map((meta, charIdx) => {
              const slotIdx = flatIndex;
              flatIndex += 1;
              return (
                <span
                  key={charIdx}
                  ref={registerSlot(slotIdx, meta)}
                  className={isGoldWord ? 'text-gold-gradient' : undefined}
                >
                  {meta.char}
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  ));

  if (as === 'h1') {
    return (
      <h1 aria-label={fullText} className={className}>
        {content}
      </h1>
    );
  }
  if (as === 'h2') {
    return (
      <h2 aria-label={fullText} className={className}>
        {content}
      </h2>
    );
  }
  if (as === 'p') {
    return (
      <p aria-label={fullText} className={className}>
        {content}
      </p>
    );
  }
  return (
    <span className={className}>
      <span className="sr-only">{fullText}</span>
      {content}
    </span>
  );
});
