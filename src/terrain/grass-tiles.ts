import { vec2, vec3 } from 'gl-matrix';
import { MeshData } from '../core/mesh';
import { INSTANCE_FLOATS, Instancing } from '../core/render/instancing';
import { TerrainGrid } from './terrain-data';
import { Noise2D } from './terrain-noise';
import { SeededRandom } from '../core/seeded-random';
import { MarkedKind, PaintedKinds } from './painted-kinds';
import { PlantChannels } from './plant-channels';
import { GrassKind } from './terrain-grass';

/** The shape of a tuft (all in tuft units: 1 is its height and its reach from the middle). */
export interface GrassTuftOptions {
  /** How many blades. */
  blades?: number;
  /** Pieces a blade is made of (2 to 6): more bend more smoothly. */
  segments?: number;
  seed?: number;
  /** How far from the middle the blades stand (0 all together, 1 spread to the edge). */
  spread?: number;
  /** How far a blade's tip bends out (0 straight up). */
  lean?: number;
  /** How far the tips droop back down (0 none, 1 a lot). */
  droop?: number;
  /** A blade's width at its foot. */
  bladeWidth?: number;
  /** How much shorter some blades are than the tallest (0 all alike). */
  heightVariation?: number;
}

/** Default options for grass tuft generation. */
export const DEFAULT_TUFT: Required<GrassTuftOptions> = {
  blades: 5, segments: 3, seed: 3, spread: 0.7, lean: 0.7, droop: 0, bladeWidth: 0.14, heightVariation: 0.35,
};

/** Ready-made kinds of grass presets. */
export const GRASS_PRESETS: GrassKind[] = [
  { name: 'Meadow', tuft: { ...DEFAULT_TUFT, blades: 11, segments: 4, spread: 0.85, lean: 0.75, droop: 0.35, heightVariation: 0.55 }, height: 0.42, width: 0.34, blade: 0.02, color: [0.3, 0.46, 0.14], tipShade: 0.35, tipColor: [0.52, 0.64, 0.26], tipAmount: 0.5, weight: 1 },
  { name: 'Dry', tuft: { ...DEFAULT_TUFT, blades: 13, segments: 4, spread: 0.7, lean: 0.6, droop: 0.5, heightVariation: 0.5 }, height: 0.6, width: 0.36, blade: 0.014, color: [0.5, 0.46, 0.22], tipShade: 0.35, tipColor: [0.82, 0.73, 0.46], tipAmount: 0.65, weight: 1 },
  { name: 'Moss', tuft: { ...DEFAULT_TUFT, blades: 14, segments: 2, spread: 1, lean: 0.8, heightVariation: 0.6 }, height: 0.12, width: 0.32, blade: 0.022, color: [0.2, 0.34, 0.11], tipShade: 0.35, tipColor: [0.42, 0.52, 0.18], tipAmount: 0.4, weight: 1 },
  { name: 'Lawn', tuft: { ...DEFAULT_TUFT, blades: 18, segments: 2, spread: 1, lean: 0.5, droop: 0.1, heightVariation: 0.3 }, height: 0.06, width: 0.36, blade: 0.012, color: [0.24, 0.44, 0.12], tipShade: 0.4, tipColor: [0.44, 0.6, 0.22], tipAmount: 0.35, weight: 1, dry: 0 },
  { name: 'Rushes', tuft: { ...DEFAULT_TUFT, blades: 10, segments: 4, spread: 0.4, lean: 0.35, droop: 0.15, heightVariation: 0.4 }, height: 1.05, width: 0.3, blade: 0.016, color: [0.26, 0.38, 0.17], tipShade: 0.4, tipColor: [0.56, 0.48, 0.27], tipAmount: 0.45, weight: 1 },
  { name: 'Autumn', tuft: { ...DEFAULT_TUFT, blades: 12, segments: 4, spread: 0.8, lean: 0.8, droop: 0.5, heightVariation: 0.5 }, height: 0.42, width: 0.34, blade: 0.018, color: [0.5, 0.34, 0.14], tipShade: 0.35, tipColor: [0.76, 0.34, 0.14], tipAmount: 0.5, weight: 1 },
];

/** Tufts a square metre of new grass. */
export const GRASS_DENSITY = 8;

/** Options for grass generation. */
export interface GrassOptions {
  seed: number;
  /** Tufts a square metre where the grass covers the ground fully. */
  density: number;
  /** The layers (indices) grass grows on. */
  layers: number[];
  /** A tuft's height and width (m) at scale 1. */
  height: number;
  width: number;
  /** The water's level (terrain space) or null: no grass under it. */
  water: number | null;
  /** The kinds that grow here, and all of them: where another one was painted by itself, none of these do. */
  kinds?: { here: readonly MarkedKind[]; all: readonly MarkedKind[] };
  /** Grow on the grass layers (true), or only where grass is painted in (false). */
  fill: boolean;
}

/** Default options for grass generation. */
export const DEFAULT_GRASS: GrassOptions = { seed: 1, density: 2.5, layers: [0], height: 0.45, width: 0.3, water: null, fill: true };

/** Each layer's weight (0 to 1) at a terrain-space point. */
export type GrassCover = (x: number, z: number, out: Float32Array) => Float32Array;

/** The plant channel painted grass lives in. */
export const GRASS_CHANNEL = PlantChannels.index('grass');

/** The mesh of a tuft, and scattering tufts over the ground a tile at a time. */
export class GrassTiles {
  /**
   * A tuft of blades in tuft units: about 1 high, within 1 of the middle. Each
   * blade tapers to a point and bends outwards (and down again with `droop`);
   * uv v goes from 0 at the foot to 1 at the tip (for the wind and the shading).
   * The normals lean up, so the blades light like the ground they grow on.
   * `GrassTiles.tuft(blades, segments, seed)` still works.
   * @param options Configuration options for the tuft shape.
   * @param segmentsArg Optional segment count, overrides options.segments.
   * @param seedArg Optional seed, overrides options.seed.
   * @returns {MeshData} The mesh data representing the grass tuft.
   */
  static tuft(options: GrassTuftOptions | number = {}, segmentsArg?: number, seedArg?: number): MeshData {
    const o = typeof options === 'number'
      ? { ...DEFAULT_TUFT, blades: options, segments: segmentsArg ?? DEFAULT_TUFT.segments, seed: seedArg ?? DEFAULT_TUFT.seed }
      : { ...DEFAULT_TUFT, ...options };
    const blades = Math.max(1, Math.round(o.blades)), segments = Math.min(6, Math.max(2, Math.round(o.segments)));
    const random = SeededRandom.create(o.seed);
    const v: vec3[] = [], n: vec3[] = [], uv: vec2[] = [], idx: number[] = [];
    for (let b = 0; b < blades; b++) {
      const a = (b / blades) * Math.PI * 2 + random() * 0.8;
      const r = o.spread * (0.214 + random() * 0.786);
      const ox = Math.cos(a) * r, oz = Math.sin(a) * r;
      const facing = a + Math.PI / 2 + (random() - 0.5) * 1.2;
      const fx = Math.cos(facing), fz = Math.sin(facing);
      const lean = o.lean * (0.357 + random() * 0.643);
      const height = 1 - o.heightVariation + random() * o.heightVariation;
      const width = o.bladeWidth * (0.643 + random() * 0.357);
      const nx = -fz * 0.35, nz = fx * 0.35;
      const base = v.length;
      for (let k = 0; k <= segments; k++) {
        const t = k / segments;
        // The blade curves outwards more towards its tip, and droops back down.
        const out = lean * t * t * (1 + o.droop * 0.6);
        const cx = ox + Math.cos(a) * out, cz = oz + Math.sin(a) * out;
        const y = height * t * (1 - o.droop * 0.5 * t * t);
        const w = width * (1 - t);
        if (k < segments) {
          v.push([cx - fx * w, y, cz - fz * w], [cx + fx * w, y, cz + fz * w]);
          uv.push([0, t], [1, t]);
          n.push([nx, 1, nz], [nx, 1, nz]);
        } else {
          v.push([cx, y, cz]);
          uv.push([0.5, 1]);
          n.push([nx, 1, nz]);
        }
      }
      for (let k = 0; k < segments - 1; k++) {
        const i = base + k * 2;
        idx.push(i, i + 1, i + 3, i, i + 3, i + 2);
      }
      const last = base + (segments - 1) * 2;
      idx.push(last, last + 1, last + 2);
    }
    const m = new MeshData(v, n.map((q) => { const l = Math.hypot(q[0], q[1], q[2]); return [q[0] / l, q[1] / l, q[2] / l] as vec3; }), uv, idx);
    m.providedNormals = true;
    return m;
  }

  /**
   * The tufts of the tile of `size` metres at (tx, tz) (in tiles), packed as
   * instances in a random order, and how many there are. Only where there is a
   * chunk; the same tile and numbers always give the same tufts.
   * @param grid The terrain grid context.
   * @param tx The tile X coordinate.
   * @param tz The tile Z coordinate.
   * @param size The side length of the tile in meters.
   * @param cover Function to sample grass layer coverage at a point.
   * @param options Optional overrides for grass generation parameters.
   * @returns {{ data: Float32Array; count: number }} The packed instance data and the count of tufts.
   */
  static create(grid: TerrainGrid, tx: number, tz: number, size: number, cover: GrassCover, options: Partial<GrassOptions> = {}): { data: Float32Array; count: number } {
    const o = { ...DEFAULT_GRASS, ...options };
    const random = SeededRandom.create((o.seed * 2654435761) ^ (tx * 19349663) ^ (tz * 83492791));
    const step = 1 / Math.sqrt(Math.max(o.density, 1e-3));
    const cells = Math.max(1, Math.round(size / step));
    const cell = size / cells;
    const data = new Float32Array(cells * cells * INSTANCE_FLOATS);
    const weights = new Float32Array(8);
    // How much the grass layers cover the ground, sampled every metre or so
    // (the cover is the slow part) and read between the samples.
    const n = Math.max(1, Math.ceil(size / 1.2)), gap = size / n;
    const fits = new Float32Array((n + 1) * (n + 1));
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        let f = 0;
        if (o.fill) {
          cover(tx * size + i * gap, tz * size + j * gap, weights);
          for (const l of o.layers) f += weights[l] ?? 0;
        }
        // Grass painted in or out by hand over what the layers give.
        fits[j * (n + 1) + i] = PlantChannels.fit(Math.min(f, 1), grid.plantsAt(tx * size + i * gap, tz * size + j * gap, 1));
      }
    }
    const fitAt = (lx: number, lz: number) => {
      const fx = Math.min(lx / gap, n - 1e-6), fz = Math.min(lz / gap, n - 1e-6);
      const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j, k = j * (n + 1) + i;
      const top = fits[k] + (fits[k + 1] - fits[k]) * u, bottom = fits[k + n + 1] + (fits[k + n + 2] - fits[k + n + 1]) * u;
      return top + (bottom - top) * w;
    };
    let count = 0;
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const r0 = random(), r1 = random(), r2 = random(), r3 = random(), r4 = random(), r5 = random();
        const x = tx * size + (i + r1) * cell, z = tz * size + (j + r2) * cell;
        const [cx, cz] = grid.cellAt(x, z);
        const c = grid.get(cx, cz);
        if (!c || c.holeAtLocal(x - c.originX, z - c.originZ)) continue;
        const h = c.heightAtLocal(x - c.originX, z - c.originZ);
        if (o.water !== null && h < o.water + 0.1) continue;
        // Between the samples a little is left outside what was painted.
        if (!o.fill && grid.plantsAt(x, z, GRASS_CHANNEL) <= 0) continue;
        if (o.kinds && GrassTiles.isOthers(grid.plantKindAt(x, z, GRASS_CHANNEL), o.kinds)) continue;
        const fit = fitAt((i + r1) * cell, (j + r2) * cell);
        if (r0 >= fit * 1.15) continue;
        const scale = (0.7 + r3 * 0.6) * (0.6 + 0.4 * Math.min(fit * 1.3, 1));
        Instancing.pack(data, count++, x, h - 0.03, z, r4 * Math.PI * 2, o.width * scale, o.height * scale, 0.35 + r5 * 0.3, r1 * 6.28);
      }
    }
    // A random order, so the first n of them are spread over the whole tile.
    const tmp = new Float32Array(INSTANCE_FLOATS);
    for (let i = count - 1; i > 0; i--) {
      const k = Math.floor(random() * (i + 1));
      tmp.set(data.subarray(i * INSTANCE_FLOATS, (i + 1) * INSTANCE_FLOATS));
      data.copyWithin(i * INSTANCE_FLOATS, k * INSTANCE_FLOATS, (k + 1) * INSTANCE_FLOATS);
      data.set(tmp, k * INSTANCE_FLOATS);
    }
    return { data, count };
  }

  /** Whether a mark is that of a kind which does not grow here. */
  private static isOthers(mark: number, { here, all }: NonNullable<GrassOptions['kinds']>): boolean {
    return !!mark && PaintedKinds.chosen(mark, here) < 0 && PaintedKinds.chosen(mark, all) >= 0;
  }

  /**
   * How much of a tile's grass to draw at a distance: all near, thinning to `far` at the edge, none beyond.
   * @param distance The distance from the camera/center.
   * @param radius The maximum radius where grass is visible.
   * @param far The falloff factor at the edge (default 0.15).
   * @returns {number} The falloff multiplier (0 to 1).
   */
  static falloff(distance: number, radius: number, far = 0.15): number {
    if (distance >= radius) return 0;
    const t = Math.max(0, (distance - radius * 0.35) / (radius * 0.65));
    return 1 - (1 - far) * t * t * (3 - 2 * t);
  }

  /**
   * Splits a tile's tufts (packed with height and width 1) among kinds: each
   * tuft picks one by the kinds' weights, in patches as large noises say
   * (`patches` 0 for an even mix, 1 for clear patches), and is scaled to its
   * kind's size. The tufts keep their random order within each kind.
   * @param data The packed instance data from GrassTiles.create.
   * @param count The total number of tufts in the data.
   * @param kinds Array of GrassKind definitions to split among.
   * @param seed The seed for noise generation.
   * @param patches Controls patchiness (0=even mix, 1=clear patches).
   * @param painted The kind painted by itself at a place, or -1.
   * @returns {Array<{ data: Float32Array; count: number }>} An array where each element contains the data and count for one grass kind.
   */
  static split(data: Float32Array, count: number, kinds: { weight: number; height: number; width: number }[], seed = 1, patches = 0.7, painted: (x: number, z: number) => number = () => -1): { data: Float32Array; count: number }[] {
    const out = kinds.map(() => ({ data: new Float32Array(count * INSTANCE_FLOATS), count: 0 }));
    if (!kinds.length) return out;
    const noises = kinds.map((_, k) => new Noise2D(seed * 31 + k * 977 + 7));
    const shares = new Float32Array(kinds.length);
    for (let i = 0; i < count; i++) {
      const k0 = i * INSTANCE_FLOATS, x = data[k0], z = data[k0 + 2];
      let total = 0;
      for (let k = 0; k < kinds.length; k++) {
        const patch = Math.min(Math.max(0.5 + noises[k].get(x / 14, z / 14) * 1.6, 0), 1);
        shares[k] = Math.max(0, kinds[k].weight) * (1 - patches + patches * patch * 2);
        total += shares[k];
      }
      // A number from the tuft's place, so it keeps its kind.
      let pick = (((Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1) + 1) % 1 * total, k = 0;
      const only = painted(x, z);
      if (only >= 0) k = only;
      else if (total > 0) for (; k < kinds.length - 1; k++) { pick -= shares[k]; if (pick < 0) break; }
      const o = out[k], k1 = o.count * INSTANCE_FLOATS;
      o.data.set(data.subarray(k0, k0 + INSTANCE_FLOATS), k1);
      o.data[k1 + 4] *= kinds[k].width;
      o.data[k1 + 5] *= kinds[k].height;
      o.count++;
    }
    return out;
  }
}
