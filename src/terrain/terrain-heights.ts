/** A chunk's heights: between its vertices, and packed to save. */
export class TerrainHeights {
  /**
   * Interpolates the height within a cell based on the heights of its four corners.
   * The interpolation uses the diagonal split from (0, 0) to (1, 1).
   * @param h00 Height at corner (0, 0).
   * @param h10 Height at corner (1, 0).
   * @param h01 Height at corner (0, 1).
   * @param h11 Height at corner (1, 1).
   * @param fx Fractional X coordinate within the cell (0 to 1).
   * @param fz Fractional Z coordinate within the cell (0 to 1).
   * @returns The interpolated height.
   */
  static inCell(h00: number, h10: number, h01: number, h11: number, fx: number, fz: number): number {
    return fz > fx
      ? h00 + fz * (h01 - h00) + fx * (h11 - h01)
      : h00 + fx * (h10 - h00) + fz * (h11 - h10);
  }

  /**
   * Encodes an array of heights from Float32 to Uint16, scaling them to fit within the specified range.
   * @param heights The input array of heights (Float32Array).
   * @param range The [min, max] height range for encoding.
   * @returns The encoded height data (Uint16Array).
   */
  static encode(heights: Float32Array, range: [number, number]): Uint16Array {
    const [lo, hi] = range;
    const out = new Uint16Array(heights.length);
    const k = 65535 / (hi - lo);
    for (let i = 0; i < heights.length; i++) out[i] = Math.round(Math.min(Math.max((heights[i] - lo) * k, 0), 65535));
    return out;
  }

  /**
   * Decodes an array of heights from Uint16 back to Float32, using the specified range.
   * @param data The encoded height data (Uint16Array).
   * @param range The [min, max] height range used for encoding.
   * @param out Optional output array to store results; defaults to a new Float32Array.
   * @returns The decoded height data (Float32Array).
   */
  static decode(data: Uint16Array, range: [number, number], out: Float32Array = new Float32Array(data.length)): Float32Array {
    const [lo, hi] = range;
    const k = (hi - lo) / 65535;
    for (let i = 0; i < data.length; i++) out[i] = lo + data[i] * k;
    return out;
  }
}
