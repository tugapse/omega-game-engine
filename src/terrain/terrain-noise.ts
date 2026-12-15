// Seeded 2D gradient noise and fractal sums of it, for generating relief.
// Pure TypeScript (no Math.random), so the same seed gives the same terrain
// everywhere, and chunks generated apart join because they read the same
// world coordinates.
import { TerrainGrid } from './terrain-data';
import { gridArea, Heightmap } from './terrain-heightmap';
import { biomeField, BiomeOptions, BiomeOverride, MAX_BIOMES } from './terrain-biomes';

/**
 * A small seeded random generator (mulberry32).
 * @param seed The initial seed for the random number generator.
 * @returns A function that generates a pseudo-random float between 0 and 1.
 */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Perlin-style gradient noise in 2D, about -1 to 1.
 * Implements a seeded, deterministic noise function suitable for terrain generation.
 */
export class Noise2D {
  private readonly perm = new Uint8Array(512);
  private readonly gx = new Float32Array(256);
  private readonly gz = new Float32Array(256);

  /**
   * Creates an instance of Noise2D initialized with a specific seed.
   * @param seed The seed to use for deterministic noise generation. Defaults to 1.
   */
  constructor(seed = 1) {
    const rnd = seededRandom(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      p[i] = i;
      const a = rnd() * Math.PI * 2;
      this.gx[i] = Math.cos(a);
      this.gz[i] = Math.sin(a);
    }
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }

  /**
   * The noise at (x, z). With `period` (a whole number up to 256) it repeats
   * every `period` units, for textures that tile.
   * @param x The x-coordinate.
   * @param z The z-coordinate.
   * @param period The tiling period of the noise. Defaults to 256.
   * @returns The noise value at the given coordinates.
   */
  get(x: number, z: number, period = 256): number {
    const xi = Math.floor(x), zi = Math.floor(z);
    const fx = x - xi, fz = z - zi;
    const wrap = (v: number) => ((v % period) + period) % period;
    const X = wrap(xi), Z = wrap(zi), X1 = wrap(xi + 1), Z1 = wrap(zi + 1);
    const g = (ix: number, iz: number, dx: number, dz: number) => {
      const h = this.perm[ix + this.perm[iz]];
      return this.gx[h] * dx + this.gz[h] * dz;
    };
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
    const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const a = g(X, Z, fx, fz), b = g(X1, Z, fx - 1, fz);
    const c = g(X, Z1, fx, fz - 1), d = g(X1, Z1, fx - 1, fz - 1);
    const ab = a + u * (b - a), cd = c + u * (d - c);
    return (ab + v * (cd - ab)) * 1.4142;
  }
}

/**
 * Options structure for defining the parameters of the terrain relief generation.
 * @interface
 */
export interface ReliefOptions {
  /** Seed for the noise generation. */
  seed?: number;
  /** Metres across the largest features. */
  scale?: number;
  /** Layers of detail, each half the size of the one before. */
  octaves?: number;
  /** How much each finer layer keeps (0 to 1). */
  persistence?: number;
  /** Height of the relief (m): the noise goes about ±amplitude/2 around `base`. */
  amplitude?: number;
  /** Base height offset. */
  base?: number;
  /** 0 rolling hills to 1 sharp ridges. */
  ridges?: number;
  /** Raises the high ground more than the low (1 none, 2 or more for flat valleys and peaks). */
  sharpness?: number;
}

/**
 * Calculates the height of a relief at a terrain-space point using fractal noise summation.
 * @param noise The Noise2D instance used for generating the base noise.
 * @param x The x-coordinate in terrain space.
 * @param z The z-coordinate in terrain space.
 * @param o The relief options defining the noise characteristics.
 * @returns The calculated height value at (x, z).
 */
export function relief(noise: Noise2D, x: number, z: number, o: Required<ReliefOptions>): number {
  let sum = 0, amp = 1, freq = 1 / o.scale, norm = 0;
  for (let k = 0; k < o.octaves; k++) {
    const n = noise.get(x * freq + k * 31.7, z * freq - k * 17.3);
    const ridged = 1 - Math.abs(n) * 2;
    sum += amp * (n * (1 - o.ridges) + ridged * o.ridges);
    norm += amp;
    amp *= o.persistence;
    freq *= 2;
  }
  // Gradient noise seldom passes ±0.6: stretched so the amplitude is about
  // the range of heights you get.
  let t = (sum / norm) * 0.8 + 0.5; // 0..1
  t = Math.pow(Math.min(Math.max(t, 0), 1), o.sharpness);
  return o.base + (t - 0.5) * o.amplitude;
}

/**
 * Default configuration for standard relief generation.
 * @type {Required<ReliefOptions>}
 */
export const DEFAULT_RELIEF: Required<ReliefOptions> = {
  seed: 1, scale: 256, octaves: 5, persistence: 0.5, amplitude: 60, base: 0, ridges: 0, sharpness: 1,
};

/**
 * Defines a rectangular area in terrain space over which a relief is calculated.
 * @interface
 */
export interface ReliefArea { x0: number; z0: number; x1: number; z1: number }

/**
 * Options structure extending ReliefOptions to include warping and island effects.
 * @interface
 */
export interface ReliefFieldOptions extends ReliefOptions {
  /** 0 to 1: bends the relief by more noise, for winding valleys and ridges. */
  warp?: number;
  /** 0 to 1: sinks the ground towards the edges of the area (to the bottom of the relief), with a wobbly coast. */
  island?: number;
  /**
   * A height noise added to the relief (its offset plus the noise times its
   * height), and the biomes that read it (terrain-biomes). Biomes never
   * change the height.
   */
  biomes?: BiomeOptions | null;
}

/**
 * Default configuration for relief field generation, excluding biome options.
 * @type {Required<Omit<ReliefFieldOptions, 'biomes'>>}
 */
export const DEFAULT_RELIEF_FIELD: Required<Omit<ReliefFieldOptions, 'biomes'>> = { ...DEFAULT_RELIEF, warp: 0, island: 0 };

/**
 * Represents the output of a relief calculation, providing both height and biome distribution.
 * @interface
 */
export interface ReliefFunctions {
  /** Function to retrieve the height at a given (x, z) coordinate. */
  height: (x: number, z: number) => number;
  /**
   * Function to retrieve the biomes' weights at a given (x, z) coordinate.
   * @param x The x-coordinate.
   * @param z The z-coordinate.
   * @param out Optional Float32Array to store the output weights.
   * @returns The array of biome weights (summing to 1), or null if no biomes are present.
   */
  biomes: ((x: number, z: number, out?: Float32Array) => Float32Array) | null;
}

/**
 * Smoothstep interpolation function.
 * @param a The start value.
 * @param b The end value.
 * @param x The input value to interpolate.
 * @returns The interpolated value between 0 and 1.
 */
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * A relief as a height function of terrain-space (x, z). With `image` the
 * heights come from it instead of the noise: stretched over `area`, its grey
 * 0 to 1 is base ∓ amplitude/2. `warp` and `island` work on either; the
 * island is the middle of `area` (without one there is no island). With warp
 * and island 0 it is exactly `relief`.
 * @param options Configuration options for the relief field. Defaults to empty.
 * @param area Optional bounding box for the relief calculation.
 * @param image Optional Heightmap to use instead of noise.
 * @param overrides Optional biome overrides for specific chunks.
 * @returns A function that takes (x, z) and returns the height at that point.
 */
export function heightField(options: ReliefFieldOptions = {}, area?: ReliefArea, image?: Heightmap | null, overrides: BiomeOverride[] = []): (x: number, z: number) => number {
  return reliefField(options, area, image, overrides).height;
}

/**
 * Calculates both the height function and the biome weight function for a relief field.
 * This function handles noise generation, warping, island effects, and image sampling.
 * @param options Configuration options for the relief field. Defaults to empty.
 * @param area Optional bounding box for the relief calculation.
 * @param image Optional Heightmap to use instead of noise.
 * @param overrides Optional biome overrides for specific chunks.
 * @returns An object containing the `height` function and the `biomes` weight function.
 */
export function reliefField(options: ReliefFieldOptions = {}, area?: ReliefArea, image?: Heightmap | null, overrides: BiomeOverride[] = []): ReliefFunctions {
  const s = { ...DEFAULT_RELIEF_FIELD, ...options };
  const biomes = options.biomes && options.biomes.biomes.length ? biomeField(options.biomes, s.seed, overrides) : null;
  const noise = new Noise2D(s.seed);
  const warpX = new Noise2D(s.seed + 1013), warpZ = new Noise2D(s.seed + 2027);
  const a = area ?? { x0: 0, z0: 0, x1: s.scale, z1: s.scale };
  const w = a.x1 - a.x0, d = a.z1 - a.z0;
  const cx = a.x0 + w / 2, cz = a.z0 + d / 2, r = Math.min(w, d) / 2;
  const floor = s.base - s.amplitude / 2 - 6 + (biomes ? Math.min(options.biomes!.offset - options.biomes!.height / 2, 0) : 0);
  const reach = s.warp * s.scale * 0.45, f = 1 / s.scale;
  const island = area ? s.island : 0;
  const fractal = (n: Noise2D, x: number, z: number) => n.get(x * f, z * f) + 0.5 * n.get(x * f * 2 + 5.2, z * f * 2 + 1.3);

  const sample = image
    ? (x: number, z: number) => {
        const u = Math.min(Math.max((x - a.x0) / w, 0), 1) * (image.width - 1);
        const v = Math.min(Math.max((z - a.z0) / d, 0), 1) * (image.height - 1);
        const i0 = Math.floor(u), j0 = Math.floor(v);
        const i1 = Math.min(i0 + 1, image.width - 1), j1 = Math.min(j0 + 1, image.height - 1);
        const tu = u - i0, tv = v - j0, at = (i: number, j: number) => image.data[j * image.width + i];
        const top = at(i0, j0) + (at(i1, j0) - at(i0, j0)) * tu;
        const bottom = at(i0, j1) + (at(i1, j1) - at(i0, j1)) * tu;
        return s.base + ((top + (bottom - top) * tv) / 65535 - 0.5) * s.amplitude;
      }
    : null;
  const warped = (x: number, z: number, out: [number, number]) => {
    out[0] = x; out[1] = z;
    if (reach > 0) {
      out[0] += fractal(warpX, x, z) * reach;
      out[1] += fractal(warpZ, x, z) * reach;
    }
    return out;
  };
  const p: [number, number] = [0, 0], q: [number, number] = [0, 0];
  const height = (x: number, z: number) => {
    warped(x, z, p);
    let h = sample ? sample(p[0], p[1]) : relief(noise, p[0], p[1], s);
    // The height noise adds to the relief (the biomes only read it).
    if (biomes) h += biomes.add(p[0], p[1]);
    if (island > 0) {
      const t = Math.hypot(x - cx, z - cz) / r;
      const edge = smoothstep(0.45, 1.02, t + noise.get(x * 0.012 + 40, z * 0.012 - 40) * 0.18);
      h += (floor - h) * edge * island;
    }
    return h;
  };
  const weights = biomes
    ? (x: number, z: number, out: Float32Array = new Float32Array(MAX_BIOMES)) => {
        warped(x, z, q);
        return biomes.weights(q[0], q[1], x, z, out);
      }
    : null;
  return { height, biomes: weights };
}

/**
 * Writes a height function of terrain-space (x, z) into every chunk (shared borders get the same value).
 * @param grid The TerrainGrid to populate with height data.
 * @param height The function that calculates height based on world coordinates.
 * @returns void
 */
export function generateFrom(grid: TerrainGrid, height: (x: number, z: number) => number): void {
  const n = grid.settings.resolution;
  for (const c of grid.all()) {
    const sp = c.spacing;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) c.heights[j * (n + 1) + i] = height(c.originX + i * sp, c.originZ + j * sp);
    }
    c.heightVersion++;
  }
}

/**
 * Writes a relief into every chunk (borders stay joined). `warp` and
 * `island` (laid over the box around the chunks) are optional; without them
 * it is the plain fractal relief.
 * @param grid The TerrainGrid to populate with relief data.
 * @param options The relief field options defining the terrain shape.
 * @returns void
 */
export function generateRelief(grid: TerrainGrid, options: ReliefFieldOptions = {}): void {
  generateFrom(grid, heightField(options, gridArea(grid), null, grid.biomeOverrides()));
}