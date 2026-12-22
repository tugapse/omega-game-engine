// How far each pixel of a drawn character is from its edge. A texture of
// distances stays sharp at any size, where one of colours would blur, and gives
// outlines and soft shadows from the same pixels.
// The exact distances come from two passes of the lower envelope of parabolas
// (Felzenszwalb and Huttenlocher, "Distance Transforms of Sampled Functions").

const FAR = 1e20;

/**
 * Turns drawn characters (represented by coverage) into a distance field texture.
 * @class
 */
export class DistanceField {
  /**
   * The distances of an image: 128 on the edge, more inside, less outside.
   * @static
   * @param {ArrayLike<number>} coverage How much of each pixel the character covers (0 to 255), row by row.
   * @param {number} width The image's width.
   * @param {number} height The image's height.
   * @param {number} spread The distance (px) at which the values reach 0 and 255.
   * @returns {Uint8Array} The resulting distance field texture.
   */
  static from(coverage: ArrayLike<number>, width: number, height: number, spread: number): Uint8Array {
    const size = width * height;
    const outside = new Float64Array(size), inside = new Float64Array(size);
    for (let i = 0; i < size; i++) {
      const a = coverage[i] / 255;
      // A pixel the edge crosses starts with how far the edge is from its centre.
      outside[i] = a >= 1 ? 0 : a <= 0 ? FAR : Math.max(0, 0.5 - a) ** 2;
      inside[i] = a >= 1 ? FAR : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2;
    }
    DistanceField.transform(outside, width, height);
    DistanceField.transform(inside, width, height);
    const out = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      const d = Math.sqrt(outside[i]) - Math.sqrt(inside[i]);
      out[i] = Math.max(0, Math.min(255, Math.round(255 * (0.5 - d / (2 * spread)))));
    }
    return out;
  }

  /**
   * Replaces each value with the least of value + squared distance, over the whole grid.
   * @private
   * @param {Float64Array} grid The grid data to transform.
   * @param {number} width The width of the grid.
   * @param {number} height The height of the grid.
   * @returns {void}
   */
  private static transform(grid: Float64Array, width: number, height: number): void {
    const longest = Math.max(width, height);
    const f = new Float64Array(longest), z = new Float64Array(longest + 1), v = new Uint16Array(longest);
    for (let x = 0; x < width; x++) DistanceField.line(grid, x, width, height, f, v, z);
    for (let y = 0; y < height; y++) DistanceField.line(grid, y * width, 1, width, f, v, z);
  }

  /**
   * The same for one row or column. Performs the lower envelope calculation along a line.
   * @private
   * @param {Float64Array} grid The grid data being modified.
   * @param {number} offset The starting index offset in the grid.
   * @param {number} stride The step size between elements in the grid (width for rows, 1 for columns).
   * @param {number} length The number of elements to process along this line.
   * @param {Float64Array} f Temporary array holding the input values along the line.
   * @param {Uint16Array} v Array storing the indices of the lower envelope vertices.
   * @param {Float64Array} z Array storing the parabolic coefficients (the lower envelope).
   * @returns {void}
   */
  private static line(grid: Float64Array, offset: number, stride: number, length: number, f: Float64Array, v: Uint16Array, z: Float64Array): void {
    for (let q = 0; q < length; q++) f[q] = grid[offset + q * stride];
    v[0] = 0;
    z[0] = -FAR;
    z[1] = FAR;
    for (let q = 1, k = 0; q < length; q++) {
      let s: number;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = FAR;
    }
    for (let q = 0, k = 0; q < length; q++) {
      while (z[k + 1] < q) k++;
      const r = v[k];
      grid[offset + q * stride] = f[r] + (q - r) * (q - r);
    }
  }
}