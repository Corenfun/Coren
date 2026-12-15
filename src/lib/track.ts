export type TrackPoint = readonly [number, number];
export type Vec2Point = readonly [number, readonly [number, number]];
export type Vec3Point = readonly [number, readonly [number, number, number]];

export type ScalarTrackFn = (tau: number) => number;
export type Vec2TrackFn = (tau: number) => [number, number];
export type Vec3TrackFn = (tau: number) => [number, number, number];

/**
 * Fritsch-Carlson monotone cubic Hermite spline track.
 * - Tangents at BOTH ends are flat (zero) so every move eases in and settles softly.
 * - Enforces monotonicity (alpha^2 + beta^2 <= 9) with zero overshoot.
 * - Clamps outside the keyframe range.
 */
export function createTrack(points: readonly TrackPoint[]): ScalarTrackFn {
  if (points.length === 0) {
    return () => 0;
  }

  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  const n = sorted.length;
  const times = sorted.map((p) => p[0]);
  const values = sorted.map((p) => p[1]);

  if (n === 1) {
    const constant = values[0] ?? 0;
    return () => constant;
  }

  const slopes = new Array<number>(n - 1).fill(0);
  for (let i = 0; i < n - 1; i += 1) {
    const dt = (times[i + 1] ?? 0) - (times[i] ?? 0);
    const dv = (values[i + 1] ?? 0) - (values[i] ?? 0);
    slopes[i] = dt > 0 ? dv / dt : 0;
  }

  const tangents = new Array<number>(n).fill(0);
  // Flat (zero) tangents at both ends
  tangents[0] = 0;
  tangents[n - 1] = 0;

  for (let i = 1; i < n - 1; i += 1) {
    const dPrev = slopes[i - 1] ?? 0;
    const dNext = slopes[i] ?? 0;
    if (dPrev * dNext <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (dPrev + dNext) * 0.5;
    }
  }

  for (let i = 0; i < n - 1; i += 1) {
    const d = slopes[i] ?? 0;
    if (d === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const alpha = (tangents[i] ?? 0) / d;
    const beta = (tangents[i + 1] ?? 0) / d;
    const magSq = alpha * alpha + beta * beta;
    if (magSq > 9) {
      const scale = 3 / Math.sqrt(magSq);
      tangents[i] = scale * alpha * d;
      tangents[i + 1] = scale * beta * d;
    }
  }

  const firstTime = times[0] ?? 0;
  const firstValue = values[0] ?? 0;
  const lastTime = times[n - 1] ?? 0;
  const lastValue = values[n - 1] ?? 0;

  return (tau: number): number => {
    if (tau <= firstTime) return firstValue;
    if (tau >= lastTime) return lastValue;

    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((times[mid] ?? 0) <= tau) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    const t0 = times[lo] ?? 0;
    const t1 = times[hi] ?? 0;
    const h = t1 - t0;
    if (h <= 0) return values[lo] ?? 0;

    const u = (tau - t0) / h;
    const u2 = u * u;
    const u3 = u2 * u;

    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;

    const y0 = values[lo] ?? 0;
    const y1 = values[hi] ?? 0;
    const m0 = tangents[lo] ?? 0;
    const m1 = tangents[hi] ?? 0;

    return h00 * y0 + h10 * h * m0 + h01 * y1 + h11 * h * m1;
  };
}

export function createVec2Track(points: readonly Vec2Point[]): Vec2TrackFn {
  const tx = createTrack(points.map(([t, v]) => [t, v[0]]));
  const ty = createTrack(points.map(([t, v]) => [t, v[1]]));
  return (tau: number) => [tx(tau), ty(tau)];
}

export function createVec3Track(points: readonly Vec3Point[]): Vec3TrackFn {
  const tx = createTrack(points.map(([t, v]) => [t, v[0]]));
  const ty = createTrack(points.map(([t, v]) => [t, v[1]]));
  const tz = createTrack(points.map(([t, v]) => [t, v[2]]));
  return (tau: number) => [tx(tau), ty(tau), tz(tau)];
}
