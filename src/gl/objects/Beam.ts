import { StrandObject, type StrandDrawParams } from '@/gl/objects/StrandObject';
import type { GlDrawContext } from '@/gl/objects/types';

export const BEAM_COUNT = 250;

/**
 * Beats 6, 7, 9, 10: Horn -> Ruled Hourglass -> Collapsed Braid -> Catmull-Rom Satin Tube.
 */
export class Beam extends StrandObject {
  readonly id = 'beam';

  constructor() {
    super(BEAM_COUNT, 0x4245414d);
  }

  protected override getParams(ctx: GlDrawContext): StrandDrawParams {
    const { sample } = ctx;
    return {
      mode: 1,
      reveal: sample.beamReveal,
      width: sample.beamWidth,
      dof: 14,
      focus: sample.beamFocus,
      alpha: sample.beamAlpha,
      strandCount: 1,
      brightBoost: sample.beamBrightBoost,
      anchorX: sample.beamAnchorX,
      roll: sample.beamRoll,
      hourglassMix: sample.beamHourglassMix,
      twist: sample.beamTwist,
      ringRadius: sample.beamRingRadius,
      slotSnap: sample.beamSlotSnap,
      tubeMorph: sample.tubeMorph,
      tubeRadius: sample.tubeRadius,
      tubeScale: sample.tubeScale,
      tubePushZ: sample.tubePushZ,
      tubeDriftX: sample.tubeDriftX,
      tubeTiltX: sample.tubeTiltX,
    };
  }
}
