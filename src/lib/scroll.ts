import { clamp } from '@/lib/math';

export const SCROLL_MAX_S = 18;
export const SCROLL_K_FACTOR = 0.22;
export const SCROLL_SMOOTH_TAU_SEC = 0.15;
export const MAX_DT_SEC = 0.05;

export const S_KNOTS = [0, 2.5, 3.0, 10.5, 11.1, 18.0] as const;
export const TAU_KNOTS = [3.2, 5.7, 7.0, 14.5, 15.7, 22.6] as const;

export interface ScrollState {
  s: number;
  sSm: number;
  tau: number;
  time: number;
}

export function computeScrollK(innerHeight: number): number {
  return SCROLL_K_FACTOR * Math.max(1, innerHeight);
}

export function computeTrackHeight(innerHeight: number): number {
  const k = computeScrollK(innerHeight);
  return SCROLL_MAX_S * k + Math.max(1, innerHeight);
}

export function getScrollS(): number {
  if (typeof window === 'undefined') return 0;
  const k = computeScrollK(window.innerHeight);
  return clamp(window.scrollY / k, 0, SCROLL_MAX_S);
}

/**
 * Piecewise-linear mapping from smoothed scroll unit sSm [0..18] to story time tau [3.2..22.6].
 */
export function mapSToTau(sSm: number): number {
  const s = clamp(sSm, S_KNOTS[0], S_KNOTS[S_KNOTS.length - 1] ?? SCROLL_MAX_S);
  for (let i = 0; i < S_KNOTS.length - 1; i += 1) {
    const s0 = S_KNOTS[i] ?? 0;
    const s1 = S_KNOTS[i + 1] ?? 0;
    if (s <= s1) {
      const t0 = TAU_KNOTS[i] ?? 0;
      const t1 = TAU_KNOTS[i + 1] ?? 0;
      const u = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
      return t0 + (t1 - t0) * u;
    }
  }
  return TAU_KNOTS[TAU_KNOTS.length - 1] ?? 22.6;
}

export class ScrollTimeline {
  private s = 0;
  private sSm = 0;
  private time = 0;
  private hasFirstFrame = false;

  setTargetS(nextS: number): void {
    this.s = clamp(nextS, 0, SCROLL_MAX_S);
  }

  step(rawDtSec: number, reducedMotion = false): ScrollState {
    const dt = clamp(rawDtSec, 0, MAX_DT_SEC);
    this.time += dt;

    if (!this.hasFirstFrame || reducedMotion) {
      // First frame sets sSm = target immediately (no glide on load); reduced-motion snaps.
      this.sSm = this.s;
      this.hasFirstFrame = true;
    } else {
      const decay = Math.exp(-dt / SCROLL_SMOOTH_TAU_SEC);
      this.sSm = this.s + (this.sSm - this.s) * decay;
      if (Math.abs(this.s - this.sSm) < 1e-5) {
        this.sSm = this.s;
      }
    }

    return {
      s: this.s,
      sSm: this.sSm,
      tau: mapSToTau(this.sSm),
      time: this.time,
    };
  }

  getState(): ScrollState {
    return {
      s: this.s,
      sSm: this.sSm,
      tau: mapSToTau(this.sSm),
      time: this.time,
    };
  }
}

/**
 * Observes container/viewport resize with a 100ms debounce to keep #track height synced.
 */
export function observeTrackResize(
  element: HTMLElement,
  onResize: (trackHeightPx: number) => void,
): () => void {
  let timerId: number | null = null;

  const update = () => {
    const height = Math.round(computeTrackHeight(window.innerHeight));
    element.style.height = `${String(height)}px`;
    onResize(height);
  };

  const scheduleUpdate = () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    timerId = window.setTimeout(() => {
      timerId = null;
      update();
    }, 100);
  };

  update();

  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          scheduleUpdate();
        })
      : null;
  ro?.observe(document.documentElement);
  window.addEventListener('resize', scheduleUpdate, { passive: true });

  return () => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    ro?.disconnect();
    window.removeEventListener('resize', scheduleUpdate);
  };
}
