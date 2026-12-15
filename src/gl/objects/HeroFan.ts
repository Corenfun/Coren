import { StrandObject, type StrandDrawParams } from '@/gl/objects/StrandObject';
import type { GlDrawContext } from '@/gl/objects/types';

export const HERO_FAN_SEED = 0x434f524e;
export const HERO_FAN_COUNT = 300;

export class HeroFan extends StrandObject {
  readonly id = 'hero-fan';

  constructor() {
    super(HERO_FAN_COUNT, HERO_FAN_SEED);
  }

  protected override getParams(ctx: GlDrawContext): StrandDrawParams {
    const { camera, sample } = ctx;
    return {
      mode: 0,
      reveal: sample.heroReveal,
      width: sample.heroWidth,
      dof: 18,
      focus: sample.heroFocus,
      alpha: sample.heroAlpha,
      strandCount: sample.heroDensity,
      origin: [camera.wx(sample.heroOriginX), camera.wy(sample.heroOriginY), 0],
      length: sample.heroLengthFactor * camera.halfWidth,
      spread: sample.heroSpread,
      waveAmp: sample.heroWaveAmp,
      droop: 0.05,
      curl: sample.heroCurl,
      bendMix: 0,
      neckLen: 0,
      layerSnap: 1,
      fixedLen: 0,
      wallX: sample.heroWallX,
      wallDim: sample.heroWallDim,
      wallEdgeWidth: 0.03,
    };
  }
}
