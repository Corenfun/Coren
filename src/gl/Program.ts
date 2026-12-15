/** From KHR_parallel_shader_compile. */
const COMPLETION_STATUS_KHR = 0x91b1;

/**
 * Compiling and linking only get queued here. Asking the driver for a status
 * straight away would block the main thread (seconds on Windows/D3D11), so
 * callers poll `isReady()` and then call `verify()` once before drawing.
 */
export class Program {
  readonly gl: WebGL2RenderingContext;
  readonly handle: WebGLProgram;
  private readonly shaders: readonly [WebGLShader, WebGLShader];
  private readonly canPoll: boolean;
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();

  constructor(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string) {
    this.gl = gl;
    this.canPoll = gl.getExtension('KHR_parallel_shader_compile') !== null;
    const vs = Program.queueShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fs = Program.queueShader(gl, gl.FRAGMENT_SHADER, fragmentSource);

    const program = gl.createProgram() as WebGLProgram | null;
    if (program === null) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      throw new Error('Failed to create WebGL2 program');
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    this.shaders = [vs, fs];
    this.handle = program;
  }

  private static queueShader(
    gl: WebGL2RenderingContext,
    type: number,
    source: string,
  ): WebGLShader {
    const shader = gl.createShader(type);
    if (shader === null) {
      throw new Error('Failed to create WebGL2 shader');
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  /** Never blocks. Without the extension there is nothing to poll, so it reports ready. */
  isReady(): boolean {
    if (!this.canPoll) return true;
    return this.gl.getProgramParameter(this.handle, COMPLETION_STATUS_KHR) !== false;
  }

  /** Throws with the driver's log if the program is unusable. */
  verify(): void {
    const { gl, handle, shaders } = this;
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
      const logs = [
        gl.getProgramInfoLog(handle),
        ...shaders.map((shader) => gl.getShaderInfoLog(shader)),
      ];
      throw new Error(`WebGL2 program failed: ${logs.filter(Boolean).join(' | ') || 'unknown'}`);
    }
    for (const shader of shaders) gl.deleteShader(shader);
  }

  use(): void {
    this.gl.useProgram(this.handle);
  }

  private getLocation(name: string): WebGLUniformLocation | null {
    if (this.uniforms.has(name)) {
      return this.uniforms.get(name) ?? null;
    }
    const loc = this.gl.getUniformLocation(this.handle, name);
    this.uniforms.set(name, loc);
    return loc;
  }

  setInt(name: string, value: number): void {
    const loc = this.getLocation(name);
    if (loc) this.gl.uniform1i(loc, value);
  }

  setFloat(name: string, value: number): void {
    const loc = this.getLocation(name);
    if (loc) this.gl.uniform1f(loc, value);
  }

  setVec2(name: string, x: number, y: number): void {
    const loc = this.getLocation(name);
    if (loc) this.gl.uniform2f(loc, x, y);
  }

  setVec3(name: string, x: number, y: number, z: number): void {
    const loc = this.getLocation(name);
    if (loc) this.gl.uniform3f(loc, x, y, z);
  }

  setVec4(name: string, x: number, y: number, z: number, w: number): void {
    const loc = this.getLocation(name);
    if (loc) this.gl.uniform4f(loc, x, y, z, w);
  }

  setMat4(name: string, matrix: Float32Array): void {
    const loc = this.getLocation(name);
    if (loc) this.gl.uniformMatrix4fv(loc, false, matrix);
  }

  dispose(): void {
    this.gl.deleteProgram(this.handle);
    this.uniforms.clear();
  }
}
