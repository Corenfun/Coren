import type { Camera } from '@/gl/Camera';
import type { StorySample } from '@/gl/story';

export interface GlDrawContext {
  gl: WebGL2RenderingContext;
  camera: Camera;
  width: number;
  height: number;
  dpr: number;
  time: number;
  sample: StorySample;
  colors: {
    highlight: readonly [number, number, number];
    gold: readonly [number, number, number];
    deep: readonly [number, number, number];
    stage: readonly [number, number, number];
  };
}

export interface GlObject {
  readonly id: string;
  init(gl: WebGL2RenderingContext): void;
  draw(ctx: GlDrawContext): void;
  dispose(gl: WebGL2RenderingContext): void;
}
