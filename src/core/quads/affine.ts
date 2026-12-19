// Moving, turning and scaling on a plane: x' = a·x + c·y + e, y' = b·x + d·y + f.

/** [a, b, c, d, e, f], as the 2D canvas and CSS write it. */
export type AffineMatrix = [number, number, number, number, number, number];

/** 2D transforms. */
export class Affine {
  static identity(): AffineMatrix {
    return [1, 0, 0, 1, 0, 0];
  }

  /** `outer` applied after `inner`. */
  static multiply(outer: AffineMatrix, inner: AffineMatrix): AffineMatrix {
    const [a, b, c, d, e, f] = outer, [g, h, i, j, k, l] = inner;
    return [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
  }

  /**
   * Turns and scales about a point, then moves.
   * @param x Where the point goes.
   * @param y Where the point goes.
   * @param angle Degrees, counterclockwise on a screen (y down).
   * @param scaleX Scale along x.
   * @param scaleY Scale along y.
   * @param pivotX The point that stays.
   * @param pivotY The point that stays.
   */
  static about(x: number, y: number, angle: number, scaleX: number, scaleY: number, pivotX: number, pivotY: number): AffineMatrix {
    const r = (-angle * Math.PI) / 180, cos = angle ? Math.cos(r) : 1, sin = angle ? Math.sin(r) : 0;
    const a = cos * scaleX, b = sin * scaleX, c = -sin * scaleY, d = cos * scaleY;
    return [a, b, c, d, x - a * pivotX - c * pivotY, y - b * pivotX - d * pivotY];
  }

  static apply(m: AffineMatrix, x: number, y: number): [number, number] {
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }

  /** Null when it flattens everything (a scale of 0). */
  static invert(m: AffineMatrix): AffineMatrix | null {
    const det = m[0] * m[3] - m[1] * m[2];
    if (Math.abs(det) < 1e-12) return null;
    const a = m[3] / det, b = -m[1] / det, c = -m[2] / det, d = m[0] / det;
    return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
  }

  /** The upright box around a transformed one: [left, top, right, bottom]. */
  static bounds(m: AffineMatrix, width: number, height: number): [number, number, number, number] {
    const xs: number[] = [], ys: number[] = [];
    for (const [x, y] of [[0, 0], [width, 0], [0, height], [width, height]]) {
      const p = Affine.apply(m, x, y);
      xs.push(p[0]);
      ys.push(p[1]);
    }
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
}
