import type { Program } from '@/gl/Program';
import { BRUSH_COUNT, BRUSH_SEED } from '@/gl/objects/Brush';
import { HERO_FAN_COUNT, HERO_FAN_SEED } from '@/gl/objects/HeroFan';
import { generateStrandSeeds } from '@/gl/objects/StrandObject';
import type { GlDrawContext, GlObject } from '@/gl/objects/types';
import { mulberry32 } from '@/lib/math';

const WALL_BEAD_COUNT = 300;

interface WallLayerBuffers {
  vao: WebGLVertexArrayObject;
  seed0Vbo: WebGLBuffer;
  seed1Vbo: WebGLBuffer;
  metaVbo: WebGLBuffer;
  count: number;
}

/**
 * Manages Particle Wall W1 (300 beads on HeroFan), Particle Wall W2 (300 beads on Brush),
 * and the Beat 2 Node Glow (big soft disc + hot core).
 */
export class Beads implements GlObject {
  readonly id = 'beads';

  private quadVbo: WebGLBuffer | null = null;
  private w1: WallLayerBuffers | null = null;
  private w2: WallLayerBuffers | null = null;
  private node: WallLayerBuffers | null = null;
  private program: Program | null = null;

  setProgram(program: Program): void {
    this.program = program;
  }

  init(gl: WebGL2RenderingContext): void {
    const quadVbo = gl.createBuffer() as WebGLBuffer | null;
    if (!quadVbo) {
      throw new Error('Failed to create quad VBO for Beads');
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    this.quadVbo = quadVbo;

    this.w1 = this.createWallLayer(
      gl,
      quadVbo,
      HERO_FAN_COUNT,
      HERO_FAN_SEED,
      WALL_BEAD_COUNT,
      0x7731,
    );
    this.w2 = this.createWallLayer(gl, quadVbo, BRUSH_COUNT, BRUSH_SEED, WALL_BEAD_COUNT, 0x7732);
    this.node = this.createNodeLayer(gl, quadVbo);
  }

  private createWallLayer(
    gl: WebGL2RenderingContext,
    quadVbo: WebGLBuffer,
    strandTotal: number,
    strandSeed: number,
    beadCount: number,
    beadRngSeed: number,
  ): WallLayerBuffers {
    const vao = gl.createVertexArray() as WebGLVertexArrayObject | null;
    const seed0Vbo = gl.createBuffer() as WebGLBuffer | null;
    const seed1Vbo = gl.createBuffer() as WebGLBuffer | null;
    const metaVbo = gl.createBuffer() as WebGLBuffer | null;
    if (!vao || !seed0Vbo || !seed1Vbo || !metaVbo) {
      throw new Error('Failed to create particle wall VAO/VBO');
    }

    const { seed0, seed1 } = generateStrandSeeds(strandTotal, strandSeed);
    const rng = mulberry32(beadRngSeed);

    const outSeed0 = new Float32Array(beadCount * 4);
    const outSeed1 = new Float32Array(beadCount * 4);
    const outMeta = new Float32Array(beadCount * 4);

    for (let i = 0; i < beadCount; i += 1) {
      const srcIdx = i % strandTotal;
      const srcBase = srcIdx * 4;
      const dstBase = i * 4;

      outSeed0[dstBase] = seed0[srcBase] ?? 0;
      outSeed0[dstBase + 1] = seed0[srcBase + 1] ?? 0;
      outSeed0[dstBase + 2] = seed0[srcBase + 2] ?? 0;
      outSeed0[dstBase + 3] = seed0[srcBase + 3] ?? 0;

      outSeed1[dstBase] = seed1[srcBase] ?? 0;
      outSeed1[dstBase + 1] = seed1[srcBase + 1] ?? 0;
      outSeed1[dstBase + 2] = seed1[srcBase + 2] ?? 0;
      outSeed1[dstBase + 3] = seed1[srcBase + 3] ?? 0;

      outMeta[dstBase] = rng(); // sizeR
      outMeta[dstBase + 1] = rng() < 0.07 ? 1 : 0; // ~7% big soft discs
      outMeta[dstBase + 2] = rng() < 0.38 ? 1 : 0; // ~62% crossing, ~38% twinkle
      outMeta[dstBase + 3] = rng(); // twinkleT
    }

    gl.bindVertexArray(vao);

    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, seed0Vbo);
    gl.bufferData(gl.ARRAY_BUFFER, outSeed0, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.bindBuffer(gl.ARRAY_BUFFER, seed1Vbo);
    gl.bufferData(gl.ARRAY_BUFFER, outSeed1, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);

    gl.bindBuffer(gl.ARRAY_BUFFER, metaVbo);
    gl.bufferData(gl.ARRAY_BUFFER, outMeta, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(3, 1);

    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    return { vao, seed0Vbo, seed1Vbo, metaVbo, count: beadCount };
  }

  private createNodeLayer(gl: WebGL2RenderingContext, quadVbo: WebGLBuffer): WallLayerBuffers {
    const vao = gl.createVertexArray() as WebGLVertexArrayObject | null;
    const seed0Vbo = gl.createBuffer() as WebGLBuffer | null;
    const seed1Vbo = gl.createBuffer() as WebGLBuffer | null;
    const metaVbo = gl.createBuffer() as WebGLBuffer | null;
    if (!vao || !seed0Vbo || !seed1Vbo || !metaVbo) {
      throw new Error('Failed to create node glow VAO/VBO');
    }

    // 2 instances: hot core + big soft disc
    const s0 = new Float32Array(8);
    const s1 = new Float32Array(8);
    const meta = new Float32Array([0.85, 0, 0, 0, 0.95, 1, 0, 0]);

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, seed0Vbo);
    gl.bufferData(gl.ARRAY_BUFFER, s0, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);

    gl.bindBuffer(gl.ARRAY_BUFFER, seed1Vbo);
    gl.bufferData(gl.ARRAY_BUFFER, s1, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);

    gl.bindBuffer(gl.ARRAY_BUFFER, metaVbo);
    gl.bufferData(gl.ARRAY_BUFFER, meta, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(3, 1);

    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    return { vao, seed0Vbo, seed1Vbo, metaVbo, count: 2 };
  }

  draw(ctx: GlDrawContext): void {
    const { gl, camera, width, height, dpr, time, sample, colors } = ctx;
    if (!this.program) return;

    const prog = this.program;
    prog.use();
    prog.setMat4('uViewProj', camera.viewProj);
    prog.setVec2('uRes', width, height);
    prog.setVec2('uHalfSize', camera.halfWidth, camera.halfHeight);
    prog.setFloat('uDPR', dpr);
    prog.setFloat('uTime', time);
    prog.setVec3('uGold', colors.gold[0], colors.gold[1], colors.gold[2]);
    prog.setVec3('uHighlight', colors.highlight[0], colors.highlight[1], colors.highlight[2]);

    // W1: 300 beads on HeroFan
    if (this.w1 && sample.w1Alpha > 0.0001 && sample.heroAlpha > 0.0001) {
      prog.setInt('uBeadMode', 0);
      prog.setFloat('uAlpha', sample.w1Alpha);
      prog.setVec3('uOrigin', camera.wx(sample.heroOriginX), camera.wy(sample.heroOriginY), 0);
      prog.setFloat('uLength', sample.heroLengthFactor * camera.halfWidth);
      prog.setFloat('uSpread', sample.heroSpread);
      prog.setFloat('uWaveAmp', sample.heroWaveAmp);
      prog.setFloat('uDroop', 0.05);
      prog.setFloat('uCurl', sample.heroCurl);
      prog.setFloat('uBendMix', 0);
      prog.setFloat('uNeckLen', 0);
      prog.setFloat('uLayerSnap', 1);
      prog.setFloat('uFixedLen', 0);
      prog.setFloat('uStrandCount', sample.heroDensity);
      prog.setFloat('uReveal', sample.heroReveal);
      prog.setFloat('uWallX', sample.heroWallX);

      gl.bindVertexArray(this.w1.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.w1.count);
      gl.bindVertexArray(null);
    }

    // W2: 300 beads on Brush endings
    if (this.w2 && sample.w2Alpha > 0.0001 && sample.brushAlpha > 0.0001) {
      prog.setInt('uBeadMode', 0);
      prog.setFloat('uAlpha', sample.w2Alpha);
      prog.setVec3('uOrigin', camera.wx(sample.brushNodeX), camera.wy(sample.brushNodeY), 0);
      prog.setFloat('uLength', sample.brushLengthFactor * camera.halfWidth);
      prog.setFloat('uSpread', sample.brushSpread);
      prog.setFloat('uWaveAmp', 0.14);
      prog.setFloat('uDroop', sample.brushDroop);
      prog.setFloat('uCurl', 0.12);
      prog.setFloat('uBendMix', 1);
      prog.setFloat('uNeckLen', 0.18);
      prog.setFloat('uLayerSnap', 0);
      prog.setFloat('uFixedLen', 0);
      prog.setFloat('uStrandCount', 1);
      prog.setFloat('uReveal', sample.brushReveal);
      prog.setFloat('uWallX', sample.brushWallX);

      gl.bindVertexArray(this.w2.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.w2.count);
      gl.bindVertexArray(null);
    }

    // Node Glow (Beat 2)
    if (this.node && sample.nodeGlowAlpha > 0.0001) {
      prog.setInt('uBeadMode', 1);
      prog.setFloat('uAlpha', sample.nodeGlowAlpha);
      prog.setVec3('uOrigin', camera.wx(sample.nodeX), camera.wy(sample.nodeY), 0);

      gl.bindVertexArray(this.node.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.node.count);
      gl.bindVertexArray(null);
    }
  }

  private deleteLayer(gl: WebGL2RenderingContext, layer: WallLayerBuffers | null): void {
    if (!layer) return;
    gl.deleteVertexArray(layer.vao);
    gl.deleteBuffer(layer.seed0Vbo);
    gl.deleteBuffer(layer.seed1Vbo);
    gl.deleteBuffer(layer.metaVbo);
  }

  dispose(gl: WebGL2RenderingContext): void {
    this.deleteLayer(gl, this.w1);
    this.deleteLayer(gl, this.w2);
    this.deleteLayer(gl, this.node);
    if (this.quadVbo) gl.deleteBuffer(this.quadVbo);
    this.w1 = null;
    this.w2 = null;
    this.node = null;
    this.quadVbo = null;
    this.program = null;
  }
}
