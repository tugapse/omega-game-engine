// The ground of the grass layer: thin blades lying over each other, the lower ones
// darker, as grass seen from above. A tiling height field and its colours, for
// GroundTextures. Pure.
import { SeededRandom } from '../../core/seeded-random';
import { Smooth } from '../../core/smooth';
import { Noise2D } from '../terrain-noise';

type Rgb = readonly [number, number, number];

const DEEP: Rgb = [0.15, 0.185, 0.085], LOW: Rgb = [0.2, 0.25, 0.115], HIGH: Rgb = [0.345, 0.405, 0.195], STRAW: Rgb = [0.45, 0.42, 0.25];
/** Blades for each texel, their length and half width as parts of the side: 16 cm and 7 mm on a side of 5 m. */
const BLADES = 0.3, LENGTH = 0.032, HALF_WIDTH = 0.0014;

export interface GrassGroundField { heights: Float32Array; colors: Float32Array }

export class GrassGround {
  static draw(size: number, seed: number): GrassGroundField {
    const heights = new Float32Array(size * size), colors = new Float32Array(size * size * 3), random = SeededRandom.create(seed * 7919 + 3), noise = new Noise2D(seed * 101);
    for (let i = 0; i < size * size; i++) colors.set(DEEP, i * 3);
    const wide = Math.max(HALF_WIDTH * size, 0.5);
    for (let b = Math.round(size * size * BLADES); b > 0; b--) {
      const x = random() * size, y = random() * size, turn = random() * Math.PI * 2, curl = (random() - 0.5) * 1.6, long = LENGTH * size * (0.6 + random() * 0.8);
      const level = random(), dry = random() > 0.95 ? 0.6 : random() * 0.18, shade = 0.85 + random() * 0.3;
      // Patches a little lighter and yellower.
      const patch = noise.get((x / size) * 4, (y / size) * 4, 4) * 0.22;
      const tone = Smooth.clamp01(level * 0.8 + 0.1 + patch);
      const color = [0, 1, 2].map((c) => { const g = LOW[c] + (HIGH[c] - LOW[c]) * tone; return (g + (STRAW[c] - g) * dry) * shade; });
      GrassGround.blade(size, heights, colors, x, y, turn, curl, long, wide, 0.25 + level * 0.65, color);
    }
    return { heights, colors };
  }

  /** One blade, where it is above what is there. */
  private static blade(size: number, heights: Float32Array, colors: Float32Array, x: number, y: number, turn: number, curl: number, long: number, wide: number, level: number, color: readonly number[]): void {
    const steps = Math.max(2, Math.ceil(long)), mask = size - 1, across = Math.max(1, Math.round(wide * 2));
    for (let s = 0; s < steps; s++) {
      const t = s / steps, a = turn + curl * t, dx = Math.cos(a), dy = Math.sin(a);
      x += (dx * long) / steps;
      y += (dy * long) / steps;
      // Raised in the middle and falling to the tip.
      const along = level - 0.2 * t * t;
      for (let w = 0; w < across; w++) {
        const off = across === 1 ? 0 : (w / (across - 1)) * 2 - 1;
        const i = (Math.floor(y + dx * off * wide) & mask) * size + (Math.floor(x - dy * off * wide) & mask), h = along - 0.05 * off * off;
        if (h <= heights[i]) continue;
        heights[i] = h;
        for (let c = 0; c < 3; c++) colors[i * 3 + c] = color[c] * (0.8 + 0.3 * t);
      }
    }
  }
}
