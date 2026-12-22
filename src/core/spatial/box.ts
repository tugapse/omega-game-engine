// Axis-aligned boxes as six numbers, and how they stand to a view's frustum.
import { mat4 } from 'gl-matrix';

/** An axis-aligned box: min x, y, z, max x, y, z. */
export type Box = [number, number, number, number, number, number];

/** How much of a box a frustum holds. */
export enum Containment {
  Outside = 0,
  Partly = 1,
  Inside = 2,
}

/** Boxes: growing them, distances to them, and testing them against frustum planes. */
export class Boxes {
  /** A box holding nothing, to be grown. */
  static empty(): Box {
    return [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  }

  /**
   * Grows a box to hold another.
   * @param out The box grown.
   * @param b The box it must hold.
   * @returns The grown box.
   */
  static include(out: Box, b: Box): Box {
    for (let i = 0; i < 3; i++) {
      if (b[i] < out[i]) out[i] = b[i];
      if (b[i + 3] > out[i + 3]) out[i + 3] = b[i + 3];
    }
    return out;
  }

  /**
   * The distance from a point to the nearest point of a box (0 inside it).
   * @param b The box.
   * @param x The x coordinate of the point.
   * @param y The y coordinate of the point.
   * @param z The z coordinate of the point.
   * @returns The distance to the nearest point on the box.
   */
  static distance(b: Box, x: number, y: number, z: number): number {
    const dx = Math.max(b[0] - x, 0, x - b[3]), dy = Math.max(b[1] - y, 0, y - b[4]), dz = Math.max(b[2] - z, 0, z - b[5]);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  /**
   * The distance from a point to the farthest corner of a box.
   * @param b The box.
   * @param x The x coordinate of the point.
   * @param y The y coordinate of the point.
   * @param z The z coordinate of the point.
   * @returns The distance to the farthest corner of the box.
   */
  static reach(b: Box, x: number, y: number, z: number): number {
    return Math.hypot(Math.max(x - b[0], b[3] - x), Math.max(y - b[1], b[4] - y), Math.max(z - b[2], b[5] - z));
  }

  /**
   * How much of a box is within six planes (`Culling.frustumPlanes`). A box near
   * a corner of the frustum may count as partly in though it is out.
   * @param planes Six planes, their normals pointing in.
   * @param b The box, in the planes' space.
   * @returns The containment status of the box relative to the frustum.
   */
  static contained(planes: Float32Array, b: Box): Containment {
    let all = true;
    for (let p = 0; p < 24; p += 4) {
      const a = planes[p], q = planes[p + 1], c = planes[p + 2], d = planes[p + 3];
      if (a * (a > 0 ? b[3] : b[0]) + q * (q > 0 ? b[4] : b[1]) + c * (c > 0 ? b[5] : b[2]) + d < 0) return Containment.Outside;
      if (all && a * (a > 0 ? b[0] : b[3]) + q * (q > 0 ? b[1] : b[4]) + c * (c > 0 ? b[2] : b[5]) + d < 0) all = false;
    }
    return all ? Containment.Inside : Containment.Partly;
  }

  /**
   * World-space planes as a model sees them: boxes in the model's space can be
   * tested against them. Their normals are not of unit length.
   * @param planes The planes in world space.
   * @param model The model's matrix (model to world).
   * @param out Where to write them.
   * @returns The planes transformed into model space.
   */
  static toModelSpace(planes: Float32Array, model: mat4, out: Float32Array): Float32Array {
    for (let p = 0; p < 24; p += 4) {
      const a = planes[p], b = planes[p + 1], c = planes[p + 2], d = planes[p + 3];
      for (let k = 0; k < 4; k++) out[p + k] = a * model[k * 4] + b * model[k * 4 + 1] + c * model[k * 4 + 2] + d * model[k * 4 + 3];
    }
    return out;
  }
}