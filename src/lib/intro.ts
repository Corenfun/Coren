import { clamp } from '@/lib/math';

export const INTRO_TIMINGS = {
  navStart: 0.067,
  navEnd: 0.13,
  heroScrambleStart: 0.13,
  primaryWipeStart: 0.83,
  primaryWipeEnd: 1.13,
  paragraphStart: 0.97,
  paragraphEnd: 1.3,
  secondaryStart: 1.17,
  secondaryEnd: 1.3,
} as const;

export interface IntroTimestamps {
  navStart: number | null;
  heroScrambleStart: number | null;
  primaryWipeStart: number | null;
  primaryWipeEnd: number | null;
  paragraphStart: number | null;
  paragraphEnd: number | null;
  secondaryStart: number | null;
  secondaryEnd: number | null;
}

export interface IntroFrameState {
  skipped: boolean;
  elapsed: number;
  shouldTriggerScramble: boolean;
  primaryInsetRightPct: number;
  paragraphOpacity: number;
  secondaryOpacity: number;
  done: boolean;
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

export class IntroController {
  private readonly skipped: boolean;
  private scrambleTriggered = false;
  private completed = false;
  readonly timestamps: IntroTimestamps = {
    navStart: null,
    heroScrambleStart: null,
    primaryWipeStart: null,
    primaryWipeEnd: null,
    paragraphStart: null,
    paragraphEnd: null,
    secondaryStart: null,
    secondaryEnd: null,
  };

  constructor(skip: boolean) {
    this.skipped = skip;
    if (skip) {
      this.scrambleTriggered = true;
      this.completed = true;
    }
  }

  isSkipped(): boolean {
    return this.skipped;
  }

  step(elapsedSec: number): IntroFrameState {
    if (this.skipped) {
      return {
        skipped: true,
        elapsed: elapsedSec,
        shouldTriggerScramble: false,
        primaryInsetRightPct: 0,
        paragraphOpacity: 1,
        secondaryOpacity: 1,
        done: true,
      };
    }

    if (this.timestamps.navStart === null && elapsedSec >= INTRO_TIMINGS.navStart) {
      this.timestamps.navStart = elapsedSec;
    }

    let shouldTriggerScramble = false;
    if (!this.scrambleTriggered && elapsedSec >= INTRO_TIMINGS.heroScrambleStart) {
      this.scrambleTriggered = true;
      this.timestamps.heroScrambleStart = elapsedSec;
      shouldTriggerScramble = true;
    }

    if (this.timestamps.primaryWipeStart === null && elapsedSec >= INTRO_TIMINGS.primaryWipeStart) {
      this.timestamps.primaryWipeStart = elapsedSec;
    }
    if (this.timestamps.primaryWipeEnd === null && elapsedSec >= INTRO_TIMINGS.primaryWipeEnd) {
      this.timestamps.primaryWipeEnd = elapsedSec;
    }

    if (this.timestamps.paragraphStart === null && elapsedSec >= INTRO_TIMINGS.paragraphStart) {
      this.timestamps.paragraphStart = elapsedSec;
    }
    if (this.timestamps.paragraphEnd === null && elapsedSec >= INTRO_TIMINGS.paragraphEnd) {
      this.timestamps.paragraphEnd = elapsedSec;
    }

    if (this.timestamps.secondaryStart === null && elapsedSec >= INTRO_TIMINGS.secondaryStart) {
      this.timestamps.secondaryStart = elapsedSec;
    }
    if (this.timestamps.secondaryEnd === null && elapsedSec >= INTRO_TIMINGS.secondaryEnd) {
      this.timestamps.secondaryEnd = elapsedSec;
    }

    const wipeRaw =
      (elapsedSec - INTRO_TIMINGS.primaryWipeStart) /
      (INTRO_TIMINGS.primaryWipeEnd - INTRO_TIMINGS.primaryWipeStart);
    const primaryInsetRightPct = (1 - easeOutCubic(wipeRaw)) * 100;

    const paragraphOpacity = clamp(
      (elapsedSec - INTRO_TIMINGS.paragraphStart) /
        (INTRO_TIMINGS.paragraphEnd - INTRO_TIMINGS.paragraphStart),
      0,
      1,
    );

    const secondaryOpacity = clamp(
      (elapsedSec - INTRO_TIMINGS.secondaryStart) /
        (INTRO_TIMINGS.secondaryEnd - INTRO_TIMINGS.secondaryStart),
      0,
      1,
    );

    if (elapsedSec >= 1.35) {
      this.completed = true;
    }

    return {
      skipped: false,
      elapsed: elapsedSec,
      shouldTriggerScramble,
      primaryInsetRightPct,
      paragraphOpacity,
      secondaryOpacity,
      done: this.completed,
    };
  }
}
