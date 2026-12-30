/** The heights and colours of a ground texture while it is drawn. It repeats: what goes out on one side comes in on the other. */
import { SeededRandom } from '../../core/seeded-random';
import { Smooth } from '../../core/smooth';
import { Noise2D } from '../terrain-noise';

export type Rgb = readonly [number, number, number];

export class GroundField {
  readonly heights: Float32Array;
  readonly colors: Float32Array;
  readonly roughness: Float32Array;
  readonly random: () => number;
  private readonly noise: Noise2D;
  private readonly seed: number;

  constructor(readonly size: number, seed: number) {
    this.heights = new Float32Array(size * size);
    this.colors = new Float32Array(size * size * 3);
    this.roughness = new Float32Array(size * size).fill(0.92);
    this.random = SeededRandom.create(seed * 7919 + 3);
    this.noise = new Noise2D(seed * 101);
    this.seed = seed;
  }

  /** Noise with `cells` across the side, about -1 to 1. */
  at(u: number, v: number, cells: number): number {
    return this.noise.get(u * cells, v * cells, cells);
  }

  /** Noise with finer noise over it. */
  fractal(u: number, v: number, cells: number, octaves: number): number {
    let sum = 0, amount = 0.55;
    for (let o = 0; o < octaves && cells <= 256; o++, cells *= 2, amount *= 0.5) sum += this.at(u, v, cells) * amount;
    return sum;
  }

  /** Uneven cells, `cells` across the side: how far a place is from the border of its own, and that one's number (0 to 1). */
  cell(u: number, v: number, cells: number, out: { edge: number; id: number }): void {
    const x = u * cells, y = v * cells, i0 = Math.floor(x), j0 = Math.floor(y), wrap = (n: number) => ((n % cells) + cells) % cells;
    let near = 9, next = 9;
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      for (let i = i0 - 1; i <= i0 + 1; i++) {
        const h = this.hash(wrap(i), wrap(j)), dx = i + 0.1 + 0.8 * h - x, dy = j + 0.1 + 0.8 * ((h * 57.31) % 1) - y, d = dx * dx + dy * dy;
        if (d < near) { next = near; near = d; out.id = (h * 941.7) % 1; } else if (d < next) next = d;
      }
    }
    out.edge = Math.sqrt(next) - Math.sqrt(near);
  }

  /** Works out every texel. */
  fill(texel: (u: number, v: number, i: number) => void): void {
    for (let y = 0, i = 0; y < this.size; y++) for (let x = 0; x < this.size; x++, i++) texel((x + 0.5) / this.size, (y + 0.5) / this.size, i);
  }

  paint(i: number, [r, g, b]: Rgb, light = 1): void {
    this.colors[i * 3] = r * light;
    this.colors[i * 3 + 1] = g * light;
    this.colors[i * 3 + 2] = b * light;
  }

  /** Darkens a texel, as in the shade of what lies beside it. */
  shade(i: number, by: number): void {
    for (let c = 0; c < 3; c++) this.colors[i * 3 + c] *= by;
  }

  /** Darkens the hollows and lightens what stands out, by the heights `reach` texels (on a side of 512) around. */
  hollows(reach: number, strength: number): void {
    const { size, heights: h } = this, d = Math.max(Math.round((reach * size) / 512), 1);
    for (let y = 0, i = 0; y < size; y++) {
      for (let x = 0; x < size; x++, i++) {
        const out = h[i] - (h[this.index(x + d, y)] + h[this.index(x - d, y)] + h[this.index(x, y + d)] + h[this.index(x, y - d)]) / 4;
        this.shade(i, Smooth.clamp01(0.5 + (out * strength) / 2) * 2);
      }
    }
  }

  /** The index of a texel, however far outside. */
  index(x: number, y: number): number {
    const mask = this.size - 1;
    return (y & mask) * this.size + (x & mask);
  }

  static mix(a: Rgb, b: Rgb, t: number): [number, number, number] {
    const k = Smooth.clamp01(t);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }

  private hash(i: number, j: number): number {
    let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(this.seed, 982451653)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
}
