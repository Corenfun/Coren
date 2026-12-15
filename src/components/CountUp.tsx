import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface CountUpProps {
  /** Target formatted string (e.g. "19,270 MWh", "$5,343.00", "12.45K"). */
  value: string;
  durationMs?: number;
  /** Optional external gate (e.g. true only once dashboard card has risen into view). */
  ready?: boolean;
  className?: string;
}

interface ParsedMetric {
  prefix: string;
  num: number;
  decimals: number;
  useGrouping: boolean;
  suffix: string;
}

function parseFormattedMetric(raw: string): ParsedMetric | null {
  const match = /^([^0-9-]*)(-?[0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/.exec(raw.trim());
  if (!match) return null;
  const prefix = match[1] ?? '';
  const numToken = match[2] ?? '';
  const suffix = match[3] ?? '';
  const num = Number(numToken.replace(/,/g, ''));
  if (!Number.isFinite(num)) return null;
  const dotIdx = numToken.indexOf('.');
  const decimals = dotIdx >= 0 ? numToken.length - dotIdx - 1 : 0;
  const useGrouping = numToken.includes(',');
  return { prefix, num, decimals, useGrouping, suffix };
}

function formatNumberLike(n: number, parsed: ParsedMetric): string {
  const formatted = n.toLocaleString('en-US', {
    minimumFractionDigits: parsed.decimals,
    maximumFractionDigits: parsed.decimals,
    useGrouping: parsed.useGrouping,
  });
  return `${parsed.prefix}${formatted}${parsed.suffix}`;
}

/**
 * Counts up once when first visible (900ms cubic ease-out, tabular-nums).
 * Skips animation cleanly when prefers-reduced-motion is enabled.
 */
export function CountUp({ value, durationMs = 900, ready = true, className = '' }: CountUpProps) {
  const reducedMotion = useReducedMotion();
  const parsed = useMemo(() => parseFormattedMetric(value), [value]);
  const elRef = useRef<HTMLSpanElement | null>(null);
  const startedRef = useRef(false);
  const [inView, setInView] = useState(false);
  const [display, setDisplay] = useState<string>(() => (reducedMotion ? value : value));

  useEffect(() => {
    const el = elRef.current;
    if (!el || reducedMotion) {
      setDisplay(value);
      return;
    }
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
    };
  }, [reducedMotion, value]);

  useEffect(() => {
    if (reducedMotion || !parsed) {
      setDisplay(value);
      return;
    }
    if (!ready || !inView || startedRef.current) return;

    startedRef.current = true;
    let rafId = 0;
    const startMs = performance.now();

    const step = (nowMs: number) => {
      const t = Math.min(1, Math.max(0, (nowMs - startMs) / durationMs));
      const eased = 1 - Math.pow(1 - t, 3);
      const current = parsed.num * eased;
      setDisplay(t >= 1 ? value : formatNumberLike(current, parsed));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    setDisplay(formatNumberLike(0, parsed));
    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [durationMs, inView, parsed, ready, reducedMotion, value]);

  return (
    <span ref={elRef} className={`tabular-nums ${className}`}>
      {display}
    </span>
  );
}
