import { mulberry32 } from '@/lib/math';

export const SCRAMBLE_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+';
export const SCRAMBLE_GLYPH_SEC = 0.028;
export const SCRAMBLE_LINE2_DELAY_SEC = 0.27;
export const SCRAMBLE_TICK_SEC = 0.045;

export interface ScrambleGlyphMeta {
  char: string;
  resolveAt: number;
  seed: number;
}

export interface ScrambleLineTokens {
  words: readonly (readonly ScrambleGlyphMeta[])[];
}

export function buildScrambleLines(
  lines: readonly string[],
  baseSeed = 1337,
  durationMs?: number,
): ScrambleLineTokens[] {
  let glyphStep = SCRAMBLE_GLYPH_SEC;
  let lineDelay = SCRAMBLE_LINE2_DELAY_SEC;

  if (durationMs !== undefined && durationMs > 0) {
    const totalNonSpace = lines.reduce((acc, l) => acc + l.replace(/ /g, '').length, 0);
    glyphStep = totalNonSpace > 1 ? durationMs / 1000 / totalNonSpace : durationMs / 1000;
    lineDelay = glyphStep * 2;
  }

  let seedCounter = baseSeed;
  return lines.map((line, lineIndex) => {
    const lineStart = lineIndex * lineDelay;
    let nonSpaceIndex = 0;
    const words: ScrambleGlyphMeta[][] = [];
    let currentWord: ScrambleGlyphMeta[] = [];

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i] ?? ' ';
      if (ch === ' ') {
        if (currentWord.length > 0) {
          words.push(currentWord);
          currentWord = [];
        }
        words.push([{ char: ' ', resolveAt: 0, seed: 0 }]);
      } else {
        seedCounter += 17;
        currentWord.push({
          char: ch,
          resolveAt: lineStart + nonSpaceIndex * glyphStep,
          seed: seedCounter,
        });
        nonSpaceIndex += 1;
      }
    }

    if (currentWord.length > 0) {
      words.push(currentWord);
    }

    return { words };
  });
}

export function getScrambleTotalDuration(lines: readonly string[]): number {
  let maxTime = 0;
  lines.forEach((line, lineIndex) => {
    const nonSpaceCount = line.replace(/ /g, '').length;
    if (nonSpaceCount > 0) {
      const end = lineIndex * SCRAMBLE_LINE2_DELAY_SEC + (nonSpaceCount - 1) * SCRAMBLE_GLYPH_SEC;
      if (end > maxTime) maxTime = end;
    }
  });
  return maxTime;
}

export function evalScrambleGlyph(
  meta: ScrambleGlyphMeta,
  elapsedSec: number,
  reducedMotion = false,
): { char: string; opacity: number; resolved: boolean } {
  if (meta.char === ' ') {
    return { char: ' ', opacity: 1, resolved: true };
  }
  if (reducedMotion || elapsedSec >= meta.resolveAt) {
    return { char: meta.char, opacity: 1, resolved: true };
  }
  if (elapsedSec < 0) {
    return { char: meta.char, opacity: 0, resolved: false };
  }

  const bucket = Math.floor(elapsedSec / SCRAMBLE_TICK_SEC);
  const rng = mulberry32(meta.seed + bucket * 7919);
  const idx = Math.floor(rng() * SCRAMBLE_ALPHABET.length);
  return {
    char: SCRAMBLE_ALPHABET[idx] ?? '#',
    opacity: 0.45,
    resolved: false,
  };
}

/**
 * Legacy scalar-progress helper preserved for quick static previews.
 */
export function scrambleText(target: string, progress: number, seed = 1337): string {
  if (progress >= 1) return target;
  const rng = mulberry32(seed);
  const revealedCount = Math.floor(target.length * Math.max(0, progress));
  let out = '';
  for (let i = 0; i < target.length; i += 1) {
    const ch = target[i] ?? ' ';
    if (ch === ' ' || i < revealedCount) {
      out += ch;
    } else {
      const idx = Math.floor(rng() * SCRAMBLE_ALPHABET.length);
      out += SCRAMBLE_ALPHABET[idx] ?? '#';
    }
  }
  return out;
}
