import { mulberry32 } from '@/lib/math';

let initialized = false;

/**
 * Generates a static 128x128 tileable monochrome noise texture on a hidden canvas
 * and sets `--grain-url` on `:root` once at startup (3% film grain + dither).
 */
export function initFilmGrain(): void {
  if (initialized || typeof document === 'undefined') return;
  initialized = true;

  try {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    // A CPU-backed canvas: reading a GPU one back stalls start-up.
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const imageData = ctx.createImageData(size, size);
    const data = imageData.data;
    const rng = mulberry32(0x434f524e);

    for (let i = 0; i < data.length; i += 4) {
      const value = Math.floor(rng() * 256);
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }

    ctx.putImageData(imageData, 0, 0);
    const dataUrl = canvas.toDataURL('image/png');
    if (dataUrl && dataUrl.startsWith('data:image/png')) {
      document.documentElement.style.setProperty('--grain-url', `url("${dataUrl}")`);
    }
  } catch {
    // Gracefully skip in non-canvas environments such as JSDOM.
  }
}
