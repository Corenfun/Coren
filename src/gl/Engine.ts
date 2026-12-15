import { Camera } from '@/gl/Camera';
import { Program } from '@/gl/Program';
import { Targets, type TargetFormat } from '@/gl/Targets';
import { Beads } from '@/gl/objects/Beads';
import { Beam } from '@/gl/objects/Beam';
import { Bokeh } from '@/gl/objects/Bokeh';
import { Brush } from '@/gl/objects/Brush';
import { HeroFan } from '@/gl/objects/HeroFan';
import { Iris } from '@/gl/objects/Iris';
import { Tube } from '@/gl/objects/Tube';
import type { GlDrawContext } from '@/gl/objects/types';
import { BEADS_FRAGMENT_SHADER, BEADS_VERTEX_SHADER } from '@/gl/shaders/beads.glsl';
import {
  BLUR_9TAP_FRAGMENT_SHADER,
  DOWNSAMPLE_FRAGMENT_SHADER,
  FULLSCREEN_VERTEX_SHADER,
} from '@/gl/shaders/bloom.glsl';
import { BOKEH_FRAGMENT_SHADER, BOKEH_VERTEX_SHADER } from '@/gl/shaders/bokeh.glsl';
import { COMPOSITE_FRAGMENT_SHADER } from '@/gl/shaders/composite.glsl';
import { STRAND_FRAGMENT_SHADER, STRAND_VERTEX_SHADER } from '@/gl/shaders/strand.glsl';
import { sampleStory, type StorySample } from '@/gl/story';
import { clamp } from '@/lib/math';
import { ScrollTimeline, type ScrollState } from '@/lib/scroll';

export type EngineFrameListener = (
  sample: StorySample,
  scrollState: ScrollState,
  reducedMotion: boolean,
) => void;

export interface EngineMetrics {
  s: number;
  sSm: number;
  tau: number;
  time: number;
  fps: number;
  frameMs: number;
  dpr: number;
  targetFormat: TargetFormat;
  reducedMotion: boolean;
  tauOverride: number | null;
}

export interface EngineOptions {
  mode?: 'story' | 'ambient';
  onUnavailable?: () => void;
  onFrame?: EngineFrameListener;
}

function hexToLinear(hex: string): readonly [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r * r, g * g, b * b];
}

const LINEAR_COLORS = {
  highlight: hexToLinear('#f7e6c4'),
  gold: hexToLinear('#e7bd64'),
  deep: hexToLinear('#a56e36'),
  stage: hexToLinear('#0e0904'),
} as const;

const MAX_DPR = 1.6;
const MIN_DPR = 1.0;

/**
 * Imperative WebGL2 fibre engine living outside React's render cycle.
 * Pipeline per rAF:
 *   scroll/tau -> story tracks -> scene target (bokeh, strands, beads) ->
 *   bloom downsample + 2-level separable 9-tap Gaussian blur ->
 *   tone-mapped sRGB composite with 1.5/255 blue-noise dither.
 */
export class Engine {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext | null = null;
  private readonly targets: Targets | null = null;
  private readonly camera = new Camera();
  private readonly scroll = new ScrollTimeline();

  private strandProgram: Program | null = null;
  private bokehProgram: Program | null = null;
  private beadsProgram: Program | null = null;
  private downsampleProgram: Program | null = null;
  private blurProgram: Program | null = null;
  private compositeProgram: Program | null = null;

  private fsVao: WebGLVertexArrayObject | null = null;
  private fsVbo: WebGLBuffer | null = null;
  private ditherTex: WebGLTexture | null = null;

  private readonly bokeh = new Bokeh();
  private readonly heroFan = new HeroFan();
  private readonly brush = new Brush();
  private readonly beam = new Beam();
  private readonly tube = new Tube();
  private readonly iris = new Iris();
  private readonly beads = new Beads();

  private rafId: number | null = null;
  private lastPerfNow = 0;
  private reducedMotion = false;
  private paused = false;
  private disposed = false;
  private programsReady = false;
  private readonly onUnavailable: (() => void) | undefined;

  private dpr = 1;
  private isPortrait = false;
  private tauOverride: number | null = null;
  private mode: 'story' | 'ambient';
  private onFrame: EngineFrameListener | undefined;
  private drawCtx: GlDrawContext | null = null;

  // Frame timing & quality scaler (30-frame rolling window)
  private frameTimesSum = 0;
  private frameCountWindow = 0;
  private fps = 60;
  private lastFrameMs = 16.67;

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.paused = true;
      this.stop();
    } else {
      this.paused = false;
      this.lastPerfNow = performance.now();
      this.start();
    }
  };

  constructor(canvas: HTMLCanvasElement, options: EngineOptions = {}) {
    this.canvas = canvas;
    this.mode = options.mode ?? 'story';
    this.onFrame = options.onFrame;
    this.onUnavailable = options.onUnavailable;

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
      // Software rendering blocks the main thread, so use the static layout instead.
      failIfMajorPerformanceCaveat: true,
    });

    if (!gl) {
      options.onUnavailable?.();
      canvas.dispatchEvent(new CustomEvent('coren:gl-unavailable', { bubbles: true }));
      return;
    }

    this.gl = gl;
    canvas.style.opacity = '0';
    canvas.style.transition = 'opacity 600ms ease-out';
    this.dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    this.targets = new Targets(gl);

    this.strandProgram = new Program(gl, STRAND_VERTEX_SHADER, STRAND_FRAGMENT_SHADER);
    this.bokehProgram = new Program(gl, BOKEH_VERTEX_SHADER, BOKEH_FRAGMENT_SHADER);
    this.beadsProgram = new Program(gl, BEADS_VERTEX_SHADER, BEADS_FRAGMENT_SHADER);
    this.downsampleProgram = new Program(gl, FULLSCREEN_VERTEX_SHADER, DOWNSAMPLE_FRAGMENT_SHADER);
    this.blurProgram = new Program(gl, FULLSCREEN_VERTEX_SHADER, BLUR_9TAP_FRAGMENT_SHADER);
    this.compositeProgram = new Program(gl, FULLSCREEN_VERTEX_SHADER, COMPOSITE_FRAGMENT_SHADER);

    this.initFullscreenQuad(gl);
    this.initBlueNoiseTexture(gl);

    this.bokeh.setProgram(this.bokehProgram);
    this.bokeh.init(gl);

    const strandObjs = [this.heroFan, this.brush.stem, this.brush.strands, this.beam, this.iris];
    for (const strand of strandObjs) {
      strand.setProgram(this.strandProgram);
    }
    this.heroFan.init(gl);
    this.brush.init(gl);
    this.beam.init(gl);
    this.tube.init(gl);
    this.iris.init(gl);

    this.beads.setProgram(this.beadsProgram);
    this.beads.init(gl);

    this.drawCtx = {
      gl,
      camera: this.camera,
      width: 1,
      height: 1,
      dpr: this.dpr,
      time: 0,
      sample: sampleStory(3.2, 0, false),
      colors: LINEAR_COLORS,
    };

    this.resize();
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.start();
  }

  isSupported(): boolean {
    return this.gl !== null;
  }

  setScrollS(s: number): void {
    this.scroll.setTargetS(s);
  }

  setMode(mode: 'story' | 'ambient'): void {
    this.mode = mode;
  }

  setFrameListener(listener: EngineFrameListener | undefined): void {
    this.onFrame = listener;
    if (listener) {
      const scrollState = this.scroll.getState();
      const tau = this.mode === 'ambient' ? 3.2 : (this.tauOverride ?? scrollState.tau);
      const sample = sampleStory(
        tau,
        this.mode === 'ambient' ? 2.5 : scrollState.time,
        this.isPortrait,
      );
      listener(sample, scrollState, this.reducedMotion);
    }
  }

  setTauOverride(tau: number | null): void {
    this.tauOverride = tau === null ? null : clamp(tau, 3.2, 22.6);
  }

  getMetrics(): EngineMetrics {
    const state = this.scroll.getState();
    return {
      s: state.s,
      sSm: state.sSm,
      tau: this.tauOverride ?? state.tau,
      time: state.time,
      fps: this.fps,
      frameMs: this.lastFrameMs,
      dpr: this.dpr,
      targetFormat: this.targets?.getFormat() ?? 'RGBA8',
      reducedMotion: this.reducedMotion,
      tauOverride: this.tauOverride,
    };
  }

  resize(): void {
    if (!this.gl || !this.targets) return;
    const cssW = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const cssH = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.isPortrait = cssW <= 820 || cssW < cssH;
    const width = Math.max(1, Math.round(cssW * this.dpr));
    const height = Math.max(1, Math.round(cssH * this.dpr));

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    this.camera.setAspect(width, height);
    this.targets.resize(width, height);
  }

  private initFullscreenQuad(gl: WebGL2RenderingContext): void {
    const vao = gl.createVertexArray() as WebGLVertexArrayObject | null;
    const vbo = gl.createBuffer() as WebGLBuffer | null;
    if (!vao || !vbo) {
      throw new Error('Failed to create fullscreen quad');
    }

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    this.fsVao = vao;
    this.fsVbo = vbo;
  }

  private initBlueNoiseTexture(gl: WebGL2RenderingContext): void {
    const tex = gl.createTexture() as WebGLTexture | null;
    if (!tex) {
      throw new Error('Failed to create blue-noise dither texture');
    }

    // 64x64 R2 golden-ratio low-discrepancy dither tile (repeatable without low-freq clumping)
    const size = 64;
    const data = new Uint8Array(size * size);
    const phi2 = 1.324717957244746;
    const a1 = 1 / phi2;
    const a2 = 1 / (phi2 * phi2);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const val = (a1 * x + a2 * y) % 1;
        data[y * size + x] = Math.round(val * 255);
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, size, size, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.bindTexture(gl.TEXTURE_2D, null);

    this.ditherTex = tex;
  }

  private start(): void {
    if (this.rafId !== null || this.disposed || this.paused || !this.gl) return;
    this.lastPerfNow = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readonly tick = (now: number): void => {
    if (this.disposed || this.paused || !this.gl) return;

    const rawDtMs = now - this.lastPerfNow;
    this.lastPerfNow = now;
    const dtSec = clamp(rawDtMs / 1000, 0, 0.05);

    this.updateFrameStats(rawDtMs);

    const scrollState = this.scroll.step(dtSec, this.reducedMotion);
    const tau = this.mode === 'ambient' ? 3.2 : (this.tauOverride ?? scrollState.tau);
    const sample = sampleStory(
      tau,
      this.mode === 'ambient' ? 2.5 : scrollState.time,
      this.isPortrait,
    );
    if (this.mode === 'ambient') {
      // Static, dim top-right hero fan atmosphere (35% opacity) for marketplace pages
      sample.heroAlpha *= 0.35;
      sample.heroOriginY = 0.22;
      sample.heroWallDim = 1.0;
      sample.w1Alpha = 0;
      sample.w2Alpha = 0;
      sample.nodeGlowAlpha = 0;
      sample.bokehAlpha = 0;
    }
    if (this.reducedMotion) {
      // Fibres still render under reduced-motion with wave amplitude scaled x0.3
      sample.heroWaveAmp *= 0.3;
    }

    this.camera.setRig({
      dolly: sample.dolly,
      yaw: sample.yaw,
      panX: sample.panX,
      panY: sample.panY,
    });

    this.onFrame?.(sample, scrollState, this.reducedMotion);
    if (!this.programsReady && !this.finishPrograms()) {
      // Page text keeps animating while the driver compiles in the background.
      this.rafId = null;
      this.start();
      return;
    }
    this.renderFrame(scrollState.time, sample);

    this.rafId = requestAnimationFrame(this.tick);
  };

  private finishPrograms(): boolean {
    const programs = [
      this.strandProgram,
      this.bokehProgram,
      this.beadsProgram,
      this.downsampleProgram,
      this.blurProgram,
      this.compositeProgram,
    ].filter((program) => program !== null);
    if (!programs.every((program) => program.isReady())) return false;

    try {
      for (const program of programs) program.verify();
    } catch (error) {
      console.error('[Coren] Falling back to the static layout.', error);
      this.dispose();
      this.onUnavailable?.();
      return false;
    }
    this.programsReady = true;
    this.canvas.style.opacity = '1';
    return true;
  }

  private updateFrameStats(rawDtMs: number): void {
    if (rawDtMs <= 0 || rawDtMs > 500) return;
    this.lastFrameMs = this.lastFrameMs * 0.85 + rawDtMs * 0.15;
    this.fps = Math.round(1000 / Math.max(this.lastFrameMs, 1));

    this.frameTimesSum += rawDtMs;
    this.frameCountWindow += 1;

    if (this.frameCountWindow >= 30) {
      const avgMs = this.frameTimesSum / this.frameCountWindow;
      this.frameTimesSum = 0;
      this.frameCountWindow = 0;

      if (avgMs > 20 && this.dpr > MIN_DPR) {
        this.dpr = Math.max(MIN_DPR, Number((this.dpr - 0.15).toFixed(2)));
        this.resize();
      }
    }
  }

  private renderFrame(time: number, sample: ReturnType<typeof sampleStory>): void {
    const gl = this.gl;
    const targets = this.targets;
    if (
      !gl ||
      !targets ||
      !targets.scene ||
      !targets.bloomA1 ||
      !targets.bloomB1 ||
      !targets.bloomA2 ||
      !targets.bloomB2
    ) {
      return;
    }

    const { scene, bloomA1, bloomB1, bloomA2, bloomB2 } = targets;
    const [sr, sg, sb] = LINEAR_COLORS.stage;

    // 1. Bind full-res scene target and draw additive bokeh + strands + beads
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.framebuffer);
    gl.viewport(0, 0, scene.width, scene.height);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(sr, sg, sb, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const drawCtx = this.drawCtx;
    if (drawCtx) {
      drawCtx.width = scene.width;
      drawCtx.height = scene.height;
      drawCtx.dpr = this.dpr;
      drawCtx.time = time;
      drawCtx.sample = sample;

      this.bokeh.draw(drawCtx);
      this.heroFan.draw(drawCtx);
      this.brush.draw(drawCtx);
      this.beam.draw(drawCtx);
      this.tube.draw(drawCtx);
      this.iris.draw(drawCtx);
      this.beads.draw(drawCtx);
    }

    gl.disable(gl.BLEND);

    // 2. Bloom downsample & separable 9-tap Gaussian blur (two levels, H then V, repeat)
    if (this.fsVao && this.downsampleProgram && this.blurProgram) {
      gl.bindVertexArray(this.fsVao);

      // Level 1 (1/4 res): scene -> bloomA1
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA1.framebuffer);
      gl.viewport(0, 0, bloomA1.width, bloomA1.height);
      this.downsampleProgram.use();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, scene.texture);
      this.downsampleProgram.setInt('uTexture', 0);
      this.downsampleProgram.setVec2('uTexelSize', 1 / scene.width, 1 / scene.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      this.blurProgram.use();
      this.blurProgram.setInt('uTexture', 0);
      this.blurProgram.setVec2('uTexelSize', 1 / bloomA1.width, 1 / bloomA1.height);

      // Level 1 H + V pass
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB1.framebuffer);
      gl.bindTexture(gl.TEXTURE_2D, bloomA1.texture);
      this.blurProgram.setVec2('uDirection', 1, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA1.framebuffer);
      gl.bindTexture(gl.TEXTURE_2D, bloomB1.texture);
      this.blurProgram.setVec2('uDirection', 0, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Level 2 (1/8 res): bloomA1 -> bloomA2
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA2.framebuffer);
      gl.viewport(0, 0, bloomA2.width, bloomA2.height);
      this.downsampleProgram.use();
      gl.bindTexture(gl.TEXTURE_2D, bloomA1.texture);
      this.downsampleProgram.setInt('uTexture', 0);
      this.downsampleProgram.setVec2('uTexelSize', 1 / bloomA1.width, 1 / bloomA1.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      this.blurProgram.use();
      this.blurProgram.setInt('uTexture', 0);
      this.blurProgram.setVec2('uTexelSize', 1 / bloomA2.width, 1 / bloomA2.height);

      // Level 2 H + V pass (repeated twice for wide smooth halo)
      for (let pass = 0; pass < 2; pass += 1) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, bloomB2.framebuffer);
        gl.bindTexture(gl.TEXTURE_2D, bloomA2.texture);
        this.blurProgram.setVec2('uDirection', 1, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA2.framebuffer);
        gl.bindTexture(gl.TEXTURE_2D, bloomB2.texture);
        this.blurProgram.setVec2('uDirection', 0, 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }

    // 3. Composite pass to default screen framebuffer
    if (this.fsVao && this.compositeProgram) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);

      this.compositeProgram.use();

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, scene.texture);
      this.compositeProgram.setInt('uSceneTex', 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, bloomA1.texture);
      this.compositeProgram.setInt('uBlur1Tex', 1);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, bloomA2.texture);
      this.compositeProgram.setInt('uBlur2Tex', 2);

      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, this.ditherTex);
      this.compositeProgram.setInt('uDitherTex', 3);

      this.compositeProgram.setVec3('uStage', sr, sg, sb);
      this.compositeProgram.setVec2('uRes', this.canvas.width, this.canvas.height);

      gl.bindVertexArray(this.fsVao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    if (this.gl) {
      this.bokeh.dispose(this.gl);
      this.heroFan.dispose(this.gl);
      this.brush.dispose(this.gl);
      this.beam.dispose(this.gl);
      this.tube.dispose(this.gl);
      this.iris.dispose(this.gl);
      this.beads.dispose(this.gl);

      if (this.fsVao) this.gl.deleteVertexArray(this.fsVao);
      if (this.fsVbo) this.gl.deleteBuffer(this.fsVbo);
      if (this.ditherTex) this.gl.deleteTexture(this.ditherTex);

      this.strandProgram?.dispose();
      this.bokehProgram?.dispose();
      this.beadsProgram?.dispose();
      this.downsampleProgram?.dispose();
      this.blurProgram?.dispose();
      this.compositeProgram?.dispose();
      this.targets?.dispose();
    }

    this.fsVao = null;
    this.fsVbo = null;
    this.ditherTex = null;
  }
}
