export class Program {
  readonly gl: WebGL2RenderingContext;
  readonly handle: WebGLProgram;
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();

  constructor(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string) {
    this.gl = gl;
    const vs = Program.compileShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fs = Program.compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);

    const program = gl.createProgram() as WebGLProgram | null;
    if (program === null) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      throw new Error('Failed to create WebGL2 program');
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program) ?? 'Unknown link error';
      gl.deleteProgram(program);
      throw new Error(`WebGL2 program link failed: ${info}`);
    }

    this.handle = program;
  }

  private static compileShader(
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
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader) ?? 'Unknown compile error';
      gl.deleteShader(shader);
      const label = type === gl.VERTEX_SHADER ? 'vertex' : 'fragment';
      throw new Error(`WebGL2 ${label} shader compile failed: ${info}`);
    }
    return shader;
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
