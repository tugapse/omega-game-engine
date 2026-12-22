import { quat, vec3 } from 'gl-matrix';

/**
 * The 3D values the engine keeps, seen in the XY plane a 2D physics world
 * works in: x and y stay, z is the depth (kept, never simulated), and a
 * rotation is its turn around Z.
 */
export class PlaneValues {
  /** The x, y of a vector, as Rapier 2D wants it. */
  static vector(a: ArrayLike<number>): { x: number; y: number } {
    return { x: a[0], y: a[1] };
  }

  /** The angle (radians) a rotation turns around Z; turns around X and Y are dropped. */
  static angle(q: ArrayLike<number>): number {
    return 2 * Math.atan2(q[2], q[3]);
  }

  /** The rotation that turns `angle` radians around Z. */
  static rotation(angle: number, out: quat = quat.create()): quat {
    return quat.set(out, 0, 0, Math.sin(angle / 2), Math.cos(angle / 2));
  }

  /** `out` set to x, y and the given depth. */
  static point(x: number, y: number, z: number, out: vec3): vec3 {
    return vec3.set(out, x, y, z);
  }
}
