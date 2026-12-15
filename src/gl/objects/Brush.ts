import type { Program } from '@/gl/Program';
import { StrandObject, type StrandDrawParams } from '@/gl/objects/StrandObject';
import type { GlDrawContext, GlObject } from '@/gl/objects/types';

export const BRUSH_SEED = 0x42525553;
export const BRUSH_COUNT = 460;

/**
 * Beat 2 single bright stem line (1 strand, width 2.4, brightness 2.0)
 * growing from the right edge (x = 1.0) to the Brush node.
 */
class StemLine extends StrandObject {
  readonly id = 'stem-line';

  constructor() {
    super(1, 0x4c494e45);
  }

  protected override getParams(ctx: GlDrawContext): StrandDrawParams {
    const { camera, sample } = ctx;
    const startX = camera.wx(1.0);
    const endX = camera.wx(sample.nodeX);
    const len = Math.max(0.05, startX - endX);

    return {
      mode: 0,
      reveal: sample.lineReveal,
      width: 2.4,
      dof: 4,
      focus: sample.heroFocus,
      alpha: sample.lineAlpha,
      strandCount: 1,
      brightBoost: 2.0,
      origin: [startX, camera.wy(sample.nodeY), 0],
      length: len,
      spread: 0,
      waveAmp: 0.008,
      droop: 0,
      curl: 0,
      bendMix: 0,
      neckLen: 0,
      layerSnap: 0,
      fixedLen: 1,
    };
  }
}

export class Brush implements GlObject {
  readonly id = 'brush';
  readonly stem = new StemLine();
  readonly strands: BrushStrands;

  constructor() {
    this.strands = new BrushStrands();
  }

  setProgram(program: Program): void {
    this.stem.setProgram(program);
    this.strands.setProgram(program);
  }

  init(gl: WebGL2RenderingContext): void {
    this.stem.init(gl);
    this.strands.init(gl);
  }

  draw(ctx: GlDrawContext): void {
    this.stem.draw(ctx);
    this.strands.draw(ctx);
  }

  dispose(gl: WebGL2RenderingContext): void {
    this.stem.dispose(gl);
    this.strands.dispose(gl);
  }
}

class BrushStrands extends StrandObject {
  readonly id = 'brush-strands';

  constructor() {
    super(BRUSH_COUNT, BRUSH_SEED);
  }

  protected override getParams(ctx: GlDrawContext): StrandDrawParams {
    const { camera, sample } = ctx;
    return {
      mode: 0,
      reveal: sample.brushReveal,
      width: sample.brushWidth,
      dof: 15,
      focus: sample.brushFocus,
      alpha: sample.brushAlpha,
      strandCount: 1,
      origin: [camera.wx(sample.brushNodeX), camera.wy(sample.brushNodeY), 0],
      length: sample.brushLengthFactor * camera.halfWidth,
      spread: sample.brushSpread,
      waveAmp: 0.14,
      droop: sample.brushDroop,
      curl: 0.12,
      bendMix: 1,
      neckLen: 0.18,
      layerSnap: 0,
      fixedLen: 0,
      wallX: sample.brushWallX,
      wallDim: sample.brushWallDim,
      wallEdgeWidth: sample.brushWallEdgeWidth,
    };
  }
}
