export type TargetFormat = 'RGBA16F' | 'RGBA8';

export interface RenderTarget {
  framebuffer: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
}

export class Targets {
  private readonly gl: WebGL2RenderingContext;
  private supportsHalfFloat = false;
  private activeFormat: TargetFormat = 'RGBA8';

  scene: RenderTarget | null = null;
  bloomA1: RenderTarget | null = null;
  bloomB1: RenderTarget | null = null;
  bloomA2: RenderTarget | null = null;
  bloomB2: RenderTarget | null = null;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    const extFloat = gl.getExtension('EXT_color_buffer_float');
    const extHalf = gl.getExtension('EXT_color_buffer_half_float');
    this.supportsHalfFloat = Boolean(extFloat || extHalf);
    this.activeFormat = this.supportsHalfFloat ? 'RGBA16F' : 'RGBA8';
  }

  getFormat(): TargetFormat {
    return this.activeFormat;
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));

    if (this.scene && this.scene.width === w && this.scene.height === h) {
      return;
    }

    this.dispose();

    const tryFormat: TargetFormat = this.supportsHalfFloat ? 'RGBA16F' : 'RGBA8';
    if (!this.allocateAll(w, h, tryFormat)) {
      this.dispose();
      this.supportsHalfFloat = false;
      this.activeFormat = 'RGBA8';
      this.allocateAll(w, h, 'RGBA8');
    } else {
      this.activeFormat = tryFormat;
    }
  }

  private allocateAll(w: number, h: number, format: TargetFormat): boolean {
    const qW = Math.max(1, Math.floor(w * 0.25));
    const qH = Math.max(1, Math.floor(h * 0.25));
    const eW = Math.max(1, Math.floor(w * 0.125));
    const eH = Math.max(1, Math.floor(h * 0.125));

    const scene = this.createTarget(w, h, format);
    const bloomA1 = this.createTarget(qW, qH, format);
    const bloomB1 = this.createTarget(qW, qH, format);
    const bloomA2 = this.createTarget(eW, eH, format);
    const bloomB2 = this.createTarget(eW, eH, format);

    if (!scene || !bloomA1 || !bloomB1 || !bloomA2 || !bloomB2) {
      for (const target of [scene, bloomA1, bloomB1, bloomA2, bloomB2]) {
        if (target) this.deleteTarget(target);
      }
      return false;
    }

    this.scene = scene;
    this.bloomA1 = bloomA1;
    this.bloomB1 = bloomB1;
    this.bloomA2 = bloomA2;
    this.bloomB2 = bloomB2;
    return true;
  }

  private createTarget(width: number, height: number, format: TargetFormat): RenderTarget | null {
    const { gl } = this;
    const texture = gl.createTexture() as WebGLTexture | null;
    const framebuffer = gl.createFramebuffer() as WebGLFramebuffer | null;
    if (texture === null || framebuffer === null) {
      if (texture) gl.deleteTexture(texture);
      if (framebuffer) gl.deleteFramebuffer(framebuffer);
      return null;
    }

    const internalFormat = format === 'RGBA16F' ? gl.RGBA16F : gl.RGBA8;
    const type = format === 'RGBA16F' ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, gl.RGBA, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);

    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(texture);
      return null;
    }

    return { framebuffer, texture, width, height };
  }

  private deleteTarget(target: RenderTarget): void {
    this.gl.deleteFramebuffer(target.framebuffer);
    this.gl.deleteTexture(target.texture);
  }

  dispose(): void {
    for (const target of [this.scene, this.bloomA1, this.bloomB1, this.bloomA2, this.bloomB2]) {
      if (target) this.deleteTarget(target);
    }
    this.scene = null;
    this.bloomA1 = null;
    this.bloomB1 = null;
    this.bloomA2 = null;
    this.bloomB2 = null;
  }
}
