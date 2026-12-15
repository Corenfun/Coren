import { StrandObject, type StrandDrawParams } from '@/gl/objects/StrandObject';
import type { GlDrawContext } from '@/gl/objects/types';

export const IRIS_COUNT = 720;

export class Iris extends StrandObject {
  readonly id = 'iris';

  constructor() {
    super(IRIS_COUNT, 0x49524953);
  }

  protected override getParams(ctx: GlDrawContext): StrandDrawParams {
    const { sample } = ctx;
    return {
      mode: 2,
      reveal: 1,
      width: 1.4 * sample.irisScale,
      dof: 8,
      focus: 6,
      alpha: sample.irisAlpha,
      strandCount: 1,
      irisInner: sample.irisInnerRadius,
      irisOuter: sample.irisOuterRadius,
      irisTilt: sample.irisTilt,
      irisCenterY: sample.irisCenterY,
    };
  }
}
