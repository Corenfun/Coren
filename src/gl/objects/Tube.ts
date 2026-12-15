import type { GlDrawContext, GlObject } from '@/gl/objects/types';

/**
 * 16 Catmull-Rom control points (screen-fraction x, y, z-depth) for Beat 10.
 * Tube geometry morphs directly inside the Beam strand shader (`uMode == 1, uTubeMorph`).
 */
export const TUBE_CONTROL_POINTS: readonly (readonly [number, number, number])[] = [
  [-0.15, 0.92, 0],
  [0.05, 0.8, 0.1],
  [0.22, 0.62, 0.2],
  [0.35, 0.4, 0.3],
  [0.45, 0.22, 0.35],
  [0.58, 0.16, 0.35],
  [0.7, 0.26, 0.3],
  [0.74, 0.44, 0.25],
  [0.66, 0.6, 0.2],
  [0.52, 0.64, 0.2],
  [0.42, 0.56, 0.25],
  [0.4, 0.44, 0.3],
  [0.48, 0.36, 0.3],
  [0.62, 0.46, 0.3],
  [0.8, 0.7, 0.2],
  [1.15, 0.95, 0.1],
];

export class Tube implements GlObject {
  readonly id = 'tube';

  init(_gl: WebGL2RenderingContext): void {}

  draw(_ctx: GlDrawContext): void {}

  dispose(_gl: WebGL2RenderingContext): void {}
}
