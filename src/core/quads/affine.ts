// Moving, turning and scaling on a plane: x' = a·x + c·y + e, y' = b·x + d·y + f.

/**
 * @typedef {number[]} AffineMatrix
 * @description Represents a 2D affine transformation matrix as [a, b, c, d, e, f].
 * The transformation is: x' = a*x + c*y + e, y' = b*x + d*y + f.
 */
export type AffineMatrix = [number, number, number, number, number, number];

/**
 * @class Affine
 * @description Provides static methods for performing 2D affine transformations, such as translation, rotation, scaling, and inversion.
 */
export class Affine {
  /**
   * Creates the identity transformation matrix.
   * @returns {AffineMatrix} The identity matrix [1, 0, 0, 1, 0, 0].
   */
  static identity(): AffineMatrix {
    return [1, 0, 0, 1, 0, 0];
  }

  /**
   * Multiplies two affine matrices. The 'outer' matrix is applied after the 'inner' matrix.
   * @param {AffineMatrix} outer The matrix to be applied second.
   * @param {AffineMatrix} inner The matrix to be applied first.
   * @returns {AffineMatrix} The resulting composite transformation matrix.
   */
  static multiply(outer: AffineMatrix, inner: AffineMatrix): AffineMatrix {
    const [a, b, c, d, e, f] = outer, [g, h, i, j, k, l] = inner;
    return [a * g + c * h, b * g + d * h, a * i + c * j, b * i + d * j, a * k + c * l + e, b * k + d * l + f];
  }

  /**
   * Creates an affine matrix representing a transformation that rotates and scales around a specific pivot point, followed by a translation.
   * @param {number} x The final x-coordinate of the transformation's origin/anchor point.
   * @param {number} y The final y-coordinate of the transformation's origin/anchor point.
   * @param {number} angle Degrees of rotation, counterclockwise on a screen (y down).
   * @param {number} scaleX Scale factor along the x-axis.
   * @param {number} scaleY Scale factor along the y-axis.
   * @param {number} pivotX The x-coordinate of the point that remains fixed during rotation/scaling.
   * @param {number} pivotY The y-coordinate of the point that remains fixed during rotation/scaling.
   * @returns {AffineMatrix} The resulting affine transformation matrix.
   */
  static about(x: number, y: number, angle: number, scaleX: number, scaleY: number, pivotX: number, pivotY: number): AffineMatrix {
    const r = (-angle * Math.PI) / 180, cos = angle ? Math.cos(r) : 1, sin = angle ? Math.sin(r) : 0;
    const a = cos * scaleX, b = sin * scaleX, c = -sin * scaleY, d = cos * scaleY;
    return [a, b, c, d, x - a * pivotX - c * pivotY, y - b * pivotX - d * pivotY];
  }

  /**
   * Applies an affine transformation matrix to a given point (x, y).
   * @param {AffineMatrix} m The affine transformation matrix.
   * @param {number} x The initial x-coordinate.
   * @param {number} y The initial y-coordinate.
   * @returns {[number, number]} An array containing the transformed coordinates [x', y'].
   */
  static apply(m: AffineMatrix, x: number, y: number): [number, number] {
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }

  /**
   * Calculates the inverse of an affine transformation matrix.
   * @param {AffineMatrix} m The matrix to invert.
   * @returns {AffineMatrix | null} The inverse matrix, or null if the determinant is near zero (i.e., the transformation is singular/flattens space).
   */
  static invert(m: AffineMatrix): AffineMatrix | null {
    const det = m[0] * m[3] - m[1] * m[2];
    if (Math.abs(det) < 1e-12) return null;
    const a = m[3] / det, b = -m[1] / det, c = -m[2] / det, d = m[0] / det;
    return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
  }

  /**
   * Calculates the smallest upright bounding box that encloses all points of a transformed shape.
   * @param {AffineMatrix} m The affine transformation matrix.
   * @param {number} width The original width of the shape.
   * @param {number} height The original height of the shape.
   * @returns {[number, number, number, number]} An array representing the bounds: [left, top, right, bottom].
   */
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