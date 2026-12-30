// The colour a layer's ground has on average, in linear light: what a blade of
// grass takes at its foot.
import type { GroundTexture } from '../terrain-textures';

export type LinearRgb = [number, number, number];

const made = new WeakMap<ArrayLike<number>, LinearRgb>();
/** Enough texels for a mean. */
const SAMPLES = 4096;

export class GroundTint {
  /** The mean of RGBA pixels (0 to 255, sRGB). */
  static of(pixels: ArrayLike<number>): LinearRgb {
    const known = made.get(pixels);
    if (known) return known;
    const texels = pixels.length / 4, step = Math.max(1, Math.floor(texels / SAMPLES)) | 1, sum: LinearRgb = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < texels; i += step, n++) for (let c = 0; c < 3; c++) sum[c] += Math.pow(pixels[i * 4 + c] / 255, 2.2);
    const mean = sum.map((s) => s / Math.max(n, 1)) as LinearRgb;
    made.set(pixels, mean);
    return mean;
  }

  static ofGround(ground: GroundTexture): LinearRgb {
    return GroundTint.of(ground.albedo);
  }

  /** The colours mixed by weight; null where no weight is. */
  static mix(colors: readonly LinearRgb[], weights: ArrayLike<number>): LinearRgb | null {
    const out: LinearRgb = [0, 0, 0];
    let total = 0;
    colors.forEach((color, i) => {
      const w = weights[i] ?? 0;
      total += w;
      for (let c = 0; c < 3; c++) out[c] += color[c] * w;
    });
    return total > 1e-4 ? (out.map((v) => v / total) as LinearRgb) : null;
  }
}
