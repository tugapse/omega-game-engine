/** The noise that breaks up the layers' edges, the same as the shader's. */
export class RuleNoise {
  /**
   * Computes a 3D Perlin-like noise value at a given world point.
   * @param x The world x coordinate.
   * @param y The world y coordinate.
   * @param z The world z coordinate.
   * @returns A noise value between -1 and 1 (approximately).
   */
  static value(x: number, y: number, z: number): number {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
    const h = (a: number, b: number, c: number) => RuleNoise.hash(ix + a, iy + b, iz + c);
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    return lerp(
      lerp(lerp(h(0, 0, 0), h(1, 0, 0), ux), lerp(h(0, 1, 0), h(1, 1, 0), ux), uy),
      lerp(lerp(h(0, 0, 1), h(1, 0, 1), ux), lerp(h(0, 1, 1), h(1, 1, 1), ux), uy),
      uz,
    );
  }

  /**
   * Calculates the shared noise value used by terrain placement rules at a specific world point.
   * This function combines two different frequency noise samples.
   * @param x The world x coordinate.
   * @param y The world y coordinate.
   * @param z The world z coordinate.
   * @returns A combined noise value used for rule evaluation.
   */
  static at(x: number, y: number, z: number): number {
    return RuleNoise.value(x * 0.09, y * 0.09, z * 0.09) * 0.65 + RuleNoise.value(x * 0.31, y * 0.31, z * 0.31) * 0.35 - 0.5;
  }

  /**
   * Generates a pseudo-random hash value based on 3D integer coordinates.
   * @param x The x coordinate.
   * @param y The y coordinate.
   * @param z The z coordinate.
   * @returns A pseudo-random number between 0 and 1.
   */
  private static hash(x: number, y: number, z: number): number {
    let px = RuleNoise.fract(x * 0.1031), py = RuleNoise.fract(y * 0.1031), pz = RuleNoise.fract(z * 0.1031);
    const d = px * (pz + 31.32) + py * (py + 31.32) + pz * (px + 31.32);
    px += d; py += d; pz += d;
    return RuleNoise.fract((px + py) * pz);
  }

  /**
   * Calculates the fractional part of a number.
   * @param x The input number.
   * @returns The fractional part of x.
   */
  private static fract(x: number) {
    return x - Math.floor(x);
  }
}
