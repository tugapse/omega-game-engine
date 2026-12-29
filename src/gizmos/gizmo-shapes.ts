// The shapes of gizmos as points, with nothing of how they are drawn.
import { vec3 } from 'gl-matrix';

/** Takes a line, from its start to its end. */
export type LineSink = (from: vec3, to: vec3) => void;
/** Takes a triangle. */
export type TriangleSink = (a: vec3, b: vec3, c: vec3) => void;

const TURN = Math.PI * 2;
const X: vec3 = [1, 0, 0];
const Y: vec3 = [0, 1, 0];
const Z: vec3 = [0, 0, 1];

/** Lines and triangles of simple shapes. */
export class GizmoShapes {
  /** The corners of a box, by the bits of their number: x, y, z. */
  static boxCorners(center: ArrayLike<number>, size: ArrayLike<number>): vec3[] {
    return Array.from({ length: 8 }, (_, i): vec3 => [
      center[0] + (i & 1 ? 0.5 : -0.5) * size[0],
      center[1] + (i & 2 ? 0.5 : -0.5) * size[1],
      center[2] + (i & 4 ? 0.5 : -0.5) * size[2],
    ]);
  }

  /** The twelve edges between eight corners numbered as `boxCorners` does. */
  static edges(corners: readonly vec3[], line: LineSink): void {
    for (let i = 0; i < 8; i++) {
      for (const bit of [1, 2, 4]) if (!(i & bit)) line(corners[i], corners[i | bit]);
    }
  }

  /** The twelve triangles of a box. */
  static faces(corners: readonly vec3[], triangle: TriangleSink): void {
    for (const [a, b, c, d] of [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]]) {
      triangle(corners[a], corners[b], corners[c]);
      triangle(corners[a], corners[c], corners[d]);
    }
  }

  /**
   * An arc, or a whole circle, around `center`.
   * @param u Where the arc starts, of length 1.
   * @param v Where it goes to, square to `u`.
   */
  static arc(center: ArrayLike<number>, u: vec3, v: vec3, radius: number, line: LineSink, from = 0, to = TURN, steps = 32): void {
    const at = (i: number): vec3 => {
      const angle = from + ((to - from) * i) / steps, c = Math.cos(angle) * radius, s = Math.sin(angle) * radius;
      return [center[0] + u[0] * c + v[0] * s, center[1] + u[1] * c + v[1] * s, center[2] + u[2] * c + v[2] * s];
    };
    let last = at(0);
    for (let i = 1; i <= steps; i++) {
      const next = at(i);
      line(last, next);
      last = next;
    }
  }

  /** A circle that faces `normal`. */
  static circle(center: ArrayLike<number>, normal: ArrayLike<number>, radius: number, line: LineSink): void {
    const [u, v] = GizmoShapes.across(normal);
    GizmoShapes.arc(center, u, v, radius, line);
  }

  /** Three circles, one across each axis. */
  static wireSphere(center: ArrayLike<number>, radius: number, line: LineSink): void {
    GizmoShapes.arc(center, X, Y, radius, line);
    GizmoShapes.arc(center, Y, Z, radius, line);
    GizmoShapes.arc(center, Z, X, radius, line);
  }

  /** A capsule along y. `height` is the whole of it, round ends included. */
  static wireCapsule(center: ArrayLike<number>, radius: number, height: number, line: LineSink): void {
    const half = Math.max(height / 2 - radius, 0);
    const top: vec3 = [center[0], center[1] + half, center[2]], bottom: vec3 = [center[0], center[1] - half, center[2]];
    for (const [end, up] of [[top, 1], [bottom, -1]] as const) {
      GizmoShapes.arc(end, X, Z, radius, line);
      for (const side of [X, Z]) GizmoShapes.arc(end, side, [0, up, 0], radius, line, 0, Math.PI, 16);
    }
    for (const [x, z] of [[radius, 0], [-radius, 0], [0, radius], [0, -radius]]) {
      line([bottom[0] + x, bottom[1], bottom[2] + z], [top[0] + x, top[1], top[2] + z]);
    }
  }

  static sphere(center: ArrayLike<number>, radius: number, triangle: TriangleSink, rings = 12, sides = 24): void {
    const at = (ring: number, side: number): vec3 => {
      const down = (ring / rings) * Math.PI, around = (side / sides) * TURN, r = Math.sin(down) * radius;
      return [center[0] + Math.cos(around) * r, center[1] + Math.cos(down) * radius, center[2] + Math.sin(around) * r];
    };
    for (let ring = 0; ring < rings; ring++) {
      for (let side = 0; side < sides; side++) {
        const a = at(ring, side), b = at(ring, side + 1), c = at(ring + 1, side + 1), d = at(ring + 1, side);
        if (ring > 0) triangle(a, b, c);
        if (ring < rings - 1) triangle(a, c, d);
      }
    }
  }

  /** A line with a head of four strokes at `to`. */
  static arrow(from: ArrayLike<number>, to: ArrayLike<number>, head: number, line: LineSink): void {
    const start: vec3 = [from[0], from[1], from[2]], tip: vec3 = [to[0], to[1], to[2]];
    line(start, tip);
    const back = vec3.sub(vec3.create(), start, tip);
    if (!vec3.length(back)) return;
    vec3.normalize(back, back);
    for (const side of GizmoShapes.across(back)) {
      for (const sign of [head * 0.5, -head * 0.5]) {
        const end = vec3.scaleAndAdd(vec3.create(), tip, back, head);
        line(tip, vec3.scaleAndAdd(end, end, side, sign));
      }
    }
  }

  /** The eight corners of what a camera at `center` sees along +z. */
  static frustumCorners(center: ArrayLike<number>, fieldOfView: number, far: number, near: number, aspect: number): vec3[] {
    const slope = Math.tan((fieldOfView * Math.PI) / 360);
    return Array.from({ length: 8 }, (_, i): vec3 => {
      const z = i & 4 ? far : near, y = z * slope, x = y * aspect;
      return [center[0] + (i & 1 ? x : -x), center[1] + (i & 2 ? y : -y), center[2] + z];
    });
  }

  /** Two directions square to `normal` and to each other. */
  static across(normal: ArrayLike<number>): [vec3, vec3] {
    const n = vec3.normalize(vec3.create(), [normal[0], normal[1], normal[2]]);
    const u = vec3.cross(vec3.create(), n, Math.abs(n[1]) < 0.9 ? Y : X);
    vec3.normalize(u, u);
    return [u, vec3.cross(vec3.create(), n, u)];
  }
}
