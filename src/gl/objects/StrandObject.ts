import type { Program } from '@/gl/Program';
import type { GlDrawContext, GlObject } from '@/gl/objects/types';
import { mulberry32 } from '@/lib/math';

export const STRAND_SEGMENTS = 96;
const STRAND_VERTICES = STRAND_SEGMENTS * 2;

export interface StrandDrawParams {
  mode: 0 | 1 | 2;
  reveal: number;
  width: number;
  dof: number;
  focus: number;
  alpha: number;
  strandCount: number;
  brightBoost?: number;

  // Fan uniforms (mode 0)
  origin?: readonly [number, number, number];
  length?: number;
  spread?: number;
  waveAmp?: number;
  droop?: number;
  curl?: number;
  bendMix?: number;
  neckLen?: number;
  layerSnap?: number;
  fixedLen?: number;

  // Wall dimming (fragment shader)
  wallX?: number;
  wallDim?: number;
  wallEdgeWidth?: number;

  // Beam / Hourglass / Tube uniforms (mode 1)
  anchorX?: number;
  roll?: number;
  hourglassMix?: number;
  twist?: number;
  ringRadius?: number;
  slotSnap?: number;
  tubeMorph?: number;
  tubeRadius?: number;
  tubeScale?: number;
  tubePushZ?: number;
  tubeDriftX?: number;
  tubeTiltX?: number;

  // Iris uniforms (mode 2)
  irisInner?: number;
  irisOuter?: number;
  irisTilt?: number;
  irisCenterY?: number;
}

export function generateStrandSeeds(
  count: number,
  seed: number,
): { seed0: Float32Array; seed1: Float32Array } {
  const rng = mulberry32(seed);
  const seed0 = new Float32Array(count * 4);
  const seed1 = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i += 1) {
    seed0[i] = rng();
    seed1[i] = rng();
  }
  return { seed0, seed1 };
}

/**
 * Shared instanced ribbon mesh for all fibre strand objects.
 * One static 96-segment triangle strip VBO + two per-instance seed buffers (divisor 1).
 */
export abstract class StrandObject implements GlObject {
  abstract readonly id: string;
  readonly maxCount: number;
  readonly seed: number;

  private vao: WebGLVertexArrayObject | null = null;
  private stripVbo: WebGLBuffer | null = null;
  private seed0Vbo: WebGLBuffer | null = null;
  private seed1Vbo: WebGLBuffer | null = null;
  private program: Program | null = null;

  constructor(maxCount: number, seed: number) {
    this.maxCount = maxCount;
    this.seed = seed;
  }

  setProgram(program: Program): void {
    this.program = program;
  }

  init(gl: WebGL2RenderingContext): void {
    const vao = gl.createVertexArray() as WebGLVertexArrayObject | null;
    const stripVbo = gl.createBuffer() as WebGLBuffer | null;
    const seed0Vbo = gl.createBuffer() as WebGLBuffer | null;
    const seed1Vbo = gl.createBuffer() as WebGLBuffer | null;

    if (!vao || !stripVbo || !seed0Vbo || !seed1Vbo) {
      throw new Error(`Failed to allocate WebGL2 buffers for ${this.id}`);
    }

    gl.bindVertexArray(vao);

    const stripData = new Float32Array(STRAND_VERTICES * 2);
    for (let i = 0; i < STRAND_SEGMENTS; i += 1) {
      const t = i / (STRAND_SEGMENTS - 1);
      const base = i * 4;
      stripData[base] = t;
      stripData[base + 1] = -1;
      stripData[base + 2] = t;
      stripData[base + 3] = 1;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, stripVbo);
    gl.bufferData(gl.ARRAY_BUFFER, stripData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const { seed0, seed1 } = generateStrandSeeds(this.maxCount, this.seed);

    gl.bindBuffer(gl.ARRAY_BUFFER, seed0Vbo);
    gl.bufferData(gl.ARRAY_BUFFER, seed0, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.bindBuffer(gl.ARRAY_BUFFER, seed1Vbo);
    gl.bufferData(gl.ARRAY_BUFFER, seed1, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);

    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    this.vao = vao;
    this.stripVbo = stripVbo;
    this.seed0Vbo = seed0Vbo;
    this.seed1Vbo = seed1Vbo;
  }

  protected abstract getParams(ctx: GlDrawContext): StrandDrawParams;

  draw(ctx: GlDrawContext): void {
    const { gl, camera, width, height, dpr, time, colors } = ctx;
    if (!this.vao || !this.program) return;

    const p = this.getParams(ctx);
    if (p.alpha <= 0.0001 || p.reveal <= 0.0001 || p.strandCount <= 0.0001) {
      return;
    }

    const prog = this.program;
    prog.use();
    prog.setMat4('uViewProj', camera.viewProj);
    prog.setVec2('uRes', width, height);
    prog.setVec2('uHalfSize', camera.halfWidth, camera.halfHeight);
    prog.setFloat('uDPR', dpr);
    prog.setFloat('uTime', time);
    prog.setFloat('uReveal', p.reveal);
    prog.setFloat('uWidth', p.width);
    prog.setFloat('uDof', p.dof);
    prog.setFloat('uFocus', p.focus);
    prog.setFloat('uAlpha', p.alpha);
    prog.setFloat('uStrandCount', p.strandCount);
    prog.setFloat('uBrightBoost', p.brightBoost ?? 1.0);
    prog.setInt('uMode', p.mode);

    const orig = p.origin ?? [0, 0, 0];
    prog.setVec3('uOrigin', orig[0], orig[1], orig[2]);
    prog.setFloat('uLength', p.length ?? 1);
    prog.setFloat('uSpread', p.spread ?? 0);
    prog.setFloat('uWaveAmp', p.waveAmp ?? 0);
    prog.setFloat('uDroop', p.droop ?? 0);
    prog.setFloat('uCurl', p.curl ?? 0);
    prog.setFloat('uBendMix', p.bendMix ?? 0);
    prog.setFloat('uNeckLen', p.neckLen ?? 0);
    prog.setFloat('uLayerSnap', p.layerSnap ?? 0);
    prog.setFloat('uFixedLen', p.fixedLen ?? 0);

    prog.setFloat('uWallX', p.wallX ?? 0);
    prog.setFloat('uWallDim', p.wallDim ?? 1.0);
    prog.setFloat('uWallEdgeWidth', p.wallEdgeWidth ?? 0.03);

    prog.setFloat('uAnchorX', p.anchorX ?? 0.5);
    prog.setFloat('uRoll', p.roll ?? 0);
    prog.setFloat('uHourglassMix', p.hourglassMix ?? 0);
    prog.setFloat('uTwist', p.twist ?? 0);
    prog.setFloat('uRingRadius', p.ringRadius ?? 1);
    prog.setFloat('uSlotSnap', p.slotSnap ?? 0);
    prog.setFloat('uTubeMorph', p.tubeMorph ?? 0);
    prog.setFloat('uTubeRadius', p.tubeRadius ?? 0.045);
    prog.setFloat('uTubeScale', p.tubeScale ?? 1);
    prog.setFloat('uTubePushZ', p.tubePushZ ?? 0);
    prog.setFloat('uTubeDriftX', p.tubeDriftX ?? 0);
    prog.setFloat('uTubeTiltX', p.tubeTiltX ?? 0);

    prog.setFloat('uIrisInner', p.irisInner ?? 0.03);
    prog.setFloat('uIrisOuter', p.irisOuter ?? 0.05);
    prog.setFloat('uIrisTilt', p.irisTilt ?? 0.8);
    prog.setFloat('uIrisCenterY', p.irisCenterY ?? 0.5);

    prog.setVec3('uHighlight', colors.highlight[0], colors.highlight[1], colors.highlight[2]);
    prog.setVec3('uGold', colors.gold[0], colors.gold[1], colors.gold[2]);
    prog.setVec3('uDeep', colors.deep[0], colors.deep[1], colors.deep[2]);

    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, STRAND_VERTICES, this.maxCount);
    gl.bindVertexArray(null);
  }

  dispose(gl: WebGL2RenderingContext): void {
    if (this.vao) gl.deleteVertexArray(this.vao);
    if (this.stripVbo) gl.deleteBuffer(this.stripVbo);
    if (this.seed0Vbo) gl.deleteBuffer(this.seed0Vbo);
    if (this.seed1Vbo) gl.deleteBuffer(this.seed1Vbo);
    this.vao = null;
    this.stripVbo = null;
    this.seed0Vbo = null;
    this.seed1Vbo = null;
    this.program = null;
  }
}
