// Writes the live particles as the instances a shader draws (`FULL_INSTANCES`).
import { vec3 } from 'gl-matrix';
import { Sphere } from '../core/render/culling';
import { FULL_INSTANCES } from '../core/render/instancing';
import { ColorGradient } from './color-gradient';
import { ParticleBuffer } from './particle-buffer';
import { ParticleSheet } from './particle-frames';
import { ParticleSettings } from './particle-settings';
import { ParticleValues } from './particle-value';

const { floats: FLOATS } = FULL_INSTANCES;

/** How the particles look, for writing them. */
export interface ParticleStretch {
  /** Images turn only about the way to the camera: their angle goes in place of a turn. */
  images: boolean;
  /** Times their size along each axis. */
  scale: readonly [number, number, number];
  /** Seconds of their way that images are longer by. */
  stretch: number;
  /** Models turn with their way: their +Z goes first. */
  follows: boolean;
}

export class ParticleInstances {
  data = new Float32Array(0);
  private readonly _colors = new Float32Array(ColorGradient.STEPS * 4);

  /**
   * Writes them all.
   * @param ahead Seconds they are drawn ahead of their last step.
   * @param order Their places in the buffer in the order to draw them; null: as they are.
   * @param n How many of that order.
   */
  write(b: ParticleBuffer, s: ParticleSettings, look: ParticleStretch, ahead: number, order: Uint32Array | null, n = b.count): void {
    const { images, scale, follows } = look, { frames } = s, pictures = images ? ParticleSheet.count(frames) : 1, fades = s.colorOverLife.enabled, grows = s.sizeOverLife.enabled ? s.sizeOverLife.size : null;
    if (this.data.length < n * FLOATS) this.data = new Float32Array(b.capacity * FLOATS);
    const out = this.data, colors = this._colors;
    if (fades) ColorGradient.table(s.colorOverLife.gradient, colors);
    for (let p = 0; p < n; p++) {
      const i = order ? order[p] : p, k = p * FLOATS, age = b.age[i] + ahead, part = Math.min(age / b.life[i], 1);
      const vx = b.vx[i] + b.windX[i], vy = b.vy[i] + b.windY[i], vz = b.vz[i] + b.windZ[i];
      out[k] = b.x[i] + vx * ahead;
      out[k + 1] = b.y[i] + vy * ahead;
      out[k + 2] = b.z[i] + vz * ahead;
      out[k + 3] = pictures > 1 ? ParticleSheet.frame(frames, pictures, age, part, b.pick[i]) : 0;
      const x = b.turnX[i] + b.spinX[i] * age, y = b.turnY[i] + b.spinY[i] * age, z = b.turnZ[i] + b.spinZ[i] * age;
      if (images) {
        out[k + 4] = z;
        out[k + 5] = vx;
        out[k + 6] = vy;
        out[k + 7] = vz;
      } else {
        ParticleInstances.turn(out, k + 4, x, y, z);
        if (follows) ParticleInstances.follow(out, k + 4, vx, vy, vz);
      }
      const size = b.size[i] * (grows ? ParticleValues.at(grows, part, b.chance[i]) : 1);
      out[k + 8] = size * scale[0];
      out[k + 9] = size * scale[1];
      out[k + 10] = size * scale[2];
      out[k + 11] = part;
      const c = fades ? Math.round(part * (ColorGradient.STEPS - 1)) * 4 : -1;
      out[k + 12] = b.r[i] * (fades ? colors[c] : 1);
      out[k + 13] = b.g[i] * (fades ? colors[c + 1] : 1);
      out[k + 14] = b.b[i] * (fades ? colors[c + 2] : 1);
      out[k + 15] = b.a[i] * (fades ? colors[c + 3] : 1);
    }
  }

  /**
   * The sphere around them, in the space they are in. False with none.
   * @param reach How far the mesh goes from its origin, at a size of 1.
   */
  static bounds(out: Sphere, b: ParticleBuffer, s: ParticleSettings, look: ParticleStretch, reach: number): boolean {
    if (!b.count) return false;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, size = 0, speed = 0;
    for (let i = 0; i < b.count; i++) {
      const x = b.x[i], y = b.y[i], z = b.z[i];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
      size = Math.max(size, Math.abs(b.size[i]));
      speed = Math.max(speed, Math.abs(b.vx[i] + b.windX[i]), Math.abs(b.vy[i] + b.windY[i]), Math.abs(b.vz[i] + b.windZ[i]));
    }
    vec3.set(out.center, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const grown = s.sizeOverLife.enabled ? ParticleValues.reach(s.sizeOverLife.size) : 1, wide = Math.max(...look.scale.map(Math.abs));
    out.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + size * grown * wide * reach + speed * (2 / 60 + (look.images ? Math.abs(look.stretch) * Math.sqrt(3) : 0));
    return true;
  }

  /** Turns a quaternion further, so that +Z goes the way of a speed. */
  private static follow(q: Float32Array, k: number, vx: number, vy: number, vz: number): void {
    const flat = Math.hypot(vx, vz);
    if (flat + Math.abs(vy) < 1e-6) return;
    const yaw = Math.atan2(vx, vz) / 2, pitch = -Math.atan2(vy, flat) / 2, sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const ax = cy * sp, ay = sy * cp, az = -sy * sp, aw = cy * cp, bx = q[k], by = q[k + 1], bz = q[k + 2], bw = q[k + 3];
    q[k] = aw * bx + ax * bw + ay * bz - az * by;
    q[k + 1] = aw * by - ax * bz + ay * bw + az * bx;
    q[k + 2] = aw * bz + ax * by - ay * bx + az * bw;
    q[k + 3] = aw * bw - ax * bx - ay * by - az * bz;
  }

  /** A turn about x, then y, then z, as a quaternion. */
  private static turn(out: Float32Array, k: number, x: number, y: number, z: number): void {
    const sx = Math.sin(x / 2), cx = Math.cos(x / 2), sy = Math.sin(y / 2), cy = Math.cos(y / 2), sz = Math.sin(z / 2), cz = Math.cos(z / 2);
    out[k] = sx * cy * cz - cx * sy * sz;
    out[k + 1] = cx * sy * cz + sx * cy * sz;
    out[k + 2] = cx * cy * sz - sx * sy * cz;
    out[k + 3] = cx * cy * cz + sx * sy * sz;
  }
}
