import type { Program } from '@/gl/Program';
import type { GlDrawContext, GlObject } from '@/gl/objects/types';
import { mulberry32, smoothstep } from '@/lib/math';

const BOKEH_COUNT = 30;

export class Bokeh implements GlObject {
  readonly id = 'bokeh';

  private vao: WebGLVertexArrayObject | null = null;
  private quadVbo: WebGLBuffer | null = null;
  private seedVbo: WebGLBuffer | null = null;
  private program: Program | null = null;

  setProgram(program: Program): void {
    this.program = program;
  }

  init(gl: WebGL2RenderingContext): void {
    const vao = gl.createVertexArray() as WebGLVertexArrayObject | null;
    const quadVbo = gl.createBuffer() as WebGLBuffer | null;
    const seedVbo = gl.createBuffer() as WebGLBuffer | null;
    if (!vao || !quadVbo || !seedVbo) {
      throw new Error('Failed to allocate WebGL2 buffers for Bokeh');
    }

    gl.bindVertexArray(vao);

    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const rng = mulberry32(0xb04e401);
    const seeds = new Float32Array(BOKEH_COUNT * 4);
    for (let i = 0; i < BOKEH_COUNT * 4; i += 1) {
      seeds[i] = rng();
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, seedVbo);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    this.vao = vao;
    this.quadVbo = quadVbo;
    this.seedVbo = seedVbo;
  }

  draw(ctx: GlDrawContext): void {
    const { gl, camera, width, height, dpr, time, sample, colors } = ctx;
    if (!this.vao || !this.program) return;

    // Fade-in 0.9-1.8s (time-based), fade-out by tau 3.3-4.6
    const fadeIn = smoothstep(0.9, 1.8, time);
    const fadeOut = 1 - smoothstep(3.3, 4.6, sample.tau);
    const alpha = 0.42 * sample.bokehAlpha * fadeIn * fadeOut;

    if (alpha <= 0.0001) return;

    this.program.use();
    this.program.setMat4('uViewProj', camera.viewProj);
    this.program.setVec2('uRes', width, height);
    this.program.setFloat('uDPR', dpr);
    this.program.setFloat('uTime', time);
    this.program.setFloat('uTau', sample.tau);
    this.program.setFloat('uHalfWidth', camera.halfWidth);
    this.program.setFloat('uHalfHeight', camera.halfHeight);
    this.program.setVec3('uGold', colors.gold[0], colors.gold[1], colors.gold[2]);
    this.program.setFloat('uAlpha', alpha);

    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, BOKEH_COUNT);
    gl.bindVertexArray(null);
  }

  dispose(gl: WebGL2RenderingContext): void {
    if (this.vao) gl.deleteVertexArray(this.vao);
    if (this.quadVbo) gl.deleteBuffer(this.quadVbo);
    if (this.seedVbo) gl.deleteBuffer(this.seedVbo);
    this.vao = null;
    this.quadVbo = null;
    this.seedVbo = null;
    this.program = null;
  }
}
