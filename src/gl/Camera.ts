export interface CameraRig {
  dolly?: number;
  yaw?: number;
  panX?: number;
  panY?: number;
}

const FOV_DEG = 30;
const HALF_FOV_RAD = (FOV_DEG * 0.5 * Math.PI) / 180;
const TAN_HALF_FOV = Math.tan(HALF_FOV_RAD);
const BASE_Z = 6;
const NEAR = 0.1;
const FAR = 100;

export class Camera {
  readonly view = new Float32Array(16);
  readonly projection = new Float32Array(16);
  readonly viewProj = new Float32Array(16);

  private aspect = 16 / 9;
  private dolly = 0;
  private yaw = 0;
  private panX = 0;
  private panY = 0;

  get halfWidth(): number {
    return TAN_HALF_FOV * BASE_Z * this.aspect;
  }

  get halfHeight(): number {
    return TAN_HALF_FOV * BASE_Z;
  }

  getAspect(): number {
    return this.aspect;
  }

  /** Converts normalized screen x [0..1] (left..right) to world x at z=0. */
  wx(sx: number): number {
    return (sx - 0.5) * 2 * this.halfWidth;
  }

  /** Converts normalized screen y [0..1] (top..bottom) to world y at z=0. */
  wy(sy: number): number {
    return (0.5 - sy) * 2 * this.halfHeight;
  }

  /** Converts world x at z=0 to normalized screen x [0..1]. */
  sx(wx: number): number {
    return wx / (2 * this.halfWidth) + 0.5;
  }

  /** Converts world y at z=0 to normalized screen y [0..1]. */
  sy(wy: number): number {
    return 0.5 - wy / (2 * this.halfHeight);
  }

  setAspect(width: number, height: number): void {
    this.aspect = height > 0 ? width / height : 1;
    this.updateMatrices();
  }

  setRig(rig: CameraRig): void {
    this.dolly = rig.dolly ?? 0;
    this.yaw = rig.yaw ?? 0;
    this.panX = rig.panX ?? 0;
    this.panY = rig.panY ?? 0;
    this.updateMatrices();
  }

  private updateMatrices(): void {
    this.computeProjection();
    this.computeView();
    Camera.multiplyMat4(this.projection, this.view, this.viewProj);
  }

  private computeProjection(): void {
    const f = 1 / TAN_HALF_FOV;
    const nf = 1 / (NEAR - FAR);
    const out = this.projection;
    out.fill(0);
    out[0] = f / this.aspect;
    out[5] = f;
    out[10] = (FAR + NEAR) * nf;
    out[11] = -1;
    out[14] = 2 * FAR * NEAR * nf;
  }

  private computeView(): void {
    // View = RotateY(-yaw) * Translate(-panX, -panY, -(BASE_Z + dolly))
    const c = Math.cos(-this.yaw);
    const s = Math.sin(-this.yaw);
    const tx = -this.panX;
    const ty = -this.panY;
    const tz = -(BASE_Z + this.dolly);

    const out = this.view;
    out[0] = c;
    out[1] = 0;
    out[2] = -s;
    out[3] = 0;

    out[4] = 0;
    out[5] = 1;
    out[6] = 0;
    out[7] = 0;

    out[8] = s;
    out[9] = 0;
    out[10] = c;
    out[11] = 0;

    out[12] = c * tx + s * tz;
    out[13] = ty;
    out[14] = -s * tx + c * tz;
    out[15] = 1;
  }

  private static multiplyMat4(a: Float32Array, b: Float32Array, out: Float32Array): void {
    for (let col = 0; col < 4; col += 1) {
      const b0 = b[col * 4] ?? 0;
      const b1 = b[col * 4 + 1] ?? 0;
      const b2 = b[col * 4 + 2] ?? 0;
      const b3 = b[col * 4 + 3] ?? 0;
      for (let row = 0; row < 4; row += 1) {
        out[col * 4 + row] =
          (a[row] ?? 0) * b0 +
          (a[4 + row] ?? 0) * b1 +
          (a[8 + row] ?? 0) * b2 +
          (a[12 + row] ?? 0) * b3;
      }
    }
  }
}
