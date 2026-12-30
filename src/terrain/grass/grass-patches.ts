// Grass is not even: over some metres it grows taller or shorter, lighter or darker.
import { INSTANCE_FLOATS } from '../../core/render/instancing';
import { Noise2D } from '../terrain-noise';

/** Metres a patch spans, and how much the height and the tint change in them. */
const HEIGHT = { metres: 7, amount: 0.45 }, TINT = { metres: 11, amount: 0.3 };

export class GrassPatches {
  static write(data: Float32Array, count: number, seed: number): void {
    const tall = new Noise2D(seed * 53 + 19), light = new Noise2D(seed * 71 + 5);
    for (let i = 0; i < count; i++) {
      const k = i * INSTANCE_FLOATS, x = data[k], z = data[k + 2];
      data[k + 5] *= 1 + tall.get(x / HEIGHT.metres, z / HEIGHT.metres) * HEIGHT.amount;
      data[k + 6] += light.get(x / TINT.metres, z / TINT.metres) * TINT.amount;
    }
  }
}
