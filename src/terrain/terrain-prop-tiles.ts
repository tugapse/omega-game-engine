// Small terrain details from a library of props (grass, stones) on a square
// tile: candidates on a jittered grid, each kept as much as the place suits
// the entries (their layers, heights and slope, and the painting), and given
// to one entry by how well each fits times its weight. Every candidate draws
// the same random numbers whether kept or not, so a lower density only takes
// some away. A tile's instances are in a random order: drawing the first n of
// them thins it evenly (grass-like falloff).
import { vec3 } from 'gl-matrix';
import { INSTANCE_FLOATS, Instancing } from '../core/render/instancing';
import { TerrainGrid } from './terrain-data';
import { Noise2D } from './terrain-noise';
import { ENTRY_VARIANTS, TerrainPropEntry } from './terrain-prop-entries';
import { Smooth } from '../core/smooth';
import { SeededRandom } from '../core/seeded-random';
import { PlantChannels } from './plant-channels';
import { PropEntries } from './prop-entries';

/**
 * @interface EntryTileOptions
 * @description Configuration options for how a tile's props are scattered.
 */
export interface EntryTileOptions {
  /** Seed used for deterministic random generation. */
  seed: number;
  /** Candidates per square metre. */
  density: number;
  /** The water's level or null: nothing under it (nor within `shore` above it). */
  water: number | null;
  /** Shore level used for water checks. */
  shore: number;
  /** Grow where the layers suit (true), or only where painted in (false). */
  fill: boolean;
  /** The plant channel painted in or out by hand. */
  channel: number;
  /** 0 to 1: how much the details gather in patches. */
  clusters: number;
  /** Small ones the more common (stones), or sizes spread evenly (grass). */
  smallMostly: boolean;
  /** Tint range [min, max] applied to the props. */
  tint: [number, number];
  /** Per entry: metres to sink at scale 1 (the prop's footprint), 0 when unknown. */
  sinks: number[];
}

/**
 * @interface EntryTileGroup
 * @description Holds the instance data for a single prop entry on a tile.
 */
export interface EntryTileGroup {
  /** Packed instance data (e.g., position, rotation, scale). */
  data: Float32Array;
  /** The total number of instances for this entry. */
  count: number;
  /** Each instance's variant index (0 to ENTRY_VARIANTS - 1). */
  variants: Uint8Array;
}

/**
 * @interface CoverGrid
 * @description Stores the weighted fit data sampled across the tile.
 */
interface CoverGrid {
  /** Number of samples along one dimension (N). */
  n: number;
  /** Distance between samples (gap). */
  gap: number;
  /** Array containing the fit weights for all entries at all sample points. */
  fits: Float32Array[];
}

/** @constant {number[]} ALL_LAYERS */
const ALL_LAYERS = [0];
/** @constant {Float32Array} FULL */
const FULL = new Float32Array(8).fill(1);

/**
 * @class PropTiles
 * @description Provides static methods for scattering terrain props across individual tiles based on terrain data and configuration.
 */
export class PropTiles {
  /**
   * Scatters a tile for a library of entries.
   * @param grid The terrain's chunks data structure.
   * @param tx The tile's column index.
   * @param tz The tile's row index.
   * @param size The tile's side length in meters.
   * @param cover A function to calculate layer weights at a specific point (x, z).
   * @param entries The list of terrain prop entries to scatter.
   * @param fallback The default layers for entries that name none.
   * @param options Configuration options for scattering.
   * @returns An array of EntryTileGroup, one for each entry.
   */
  static create(
    grid: TerrainGrid, tx: number, tz: number, size: number,
    cover: (x: number, z: number, out: Float32Array) => Float32Array,
    entries: readonly TerrainPropEntry[], fallback: readonly number[], options: EntryTileOptions,
  ): EntryTileGroup[] {
    const o = options;
    const random = SeededRandom.create((o.seed * 2654435761) ^ (tx * 19349663) ^ (tz * 83492791) ^ 0x5bd1e995);
    const patches = new Noise2D(o.seed * 31 + 11);
    const step = 1 / Math.sqrt(Math.max(o.density, 1e-3));
    const cells = Math.max(1, Math.round(size / step));
    const cell = size / cells;
    const out: EntryTileGroup[] = entries.map(() => ({ data: new Float32Array(cells * cells * INSTANCE_FLOATS), count: 0, variants: new Uint8Array(cells * cells) }));
    if (!entries.length || o.density <= 0) return out;
    const grid2 = PropTiles.sampleFits(grid, tx, tz, size, cover, entries, fallback, o);
    const fits = new Float32Array(entries.length);
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const r0 = random(), r1 = random(), r2 = random(), r3 = random(), r4 = random(), r5 = random(), r6 = random(), r7 = random();
        const x = tx * size + (i + r1) * cell, z = tz * size + (j + r2) * cell;
        const [cx, cz] = grid.cellAt(x, z);
        const c = grid.get(cx, cz);
        if (!c || c.holeAtLocal(x - c.originX, z - c.originZ)) continue;
        const h = c.heightAtLocal(x - c.originX, z - c.originZ);
        if (o.water !== null && h < o.water + o.shore) continue;
        let best = 0;
        for (let k = 0; k < entries.length; k++) best = Math.max(best, (fits[k] = PropTiles.readFit(grid2, k, (i + r1) * cell, (j + r2) * cell)));
        if (best <= 0) continue;
        let keep = best;
        if (o.clusters > 0) keep *= 1 - o.clusters + o.clusters * Smooth.clamp01(0.5 + patches.get(x / 9, z / 9) * 1.3) * 1.6;
        if (r0 >= keep * 1.15) continue;
        const k = PropEntries.pick(fits, entries, r6);
        if (k < 0) continue;
        const [lo, hi] = entries[k].size;
        const t = o.smallMostly ? Math.pow(r3, 2.2) : r3;
        const scale = (lo + (hi - lo) * t) * (0.6 + 0.4 * Math.min(fits[k] * 1.3, 1));
        const g = out[k];
        g.variants[g.count] = Math.floor(r7 * ENTRY_VARIANTS);
        Instancing.pack(g.data, g.count++, x, h - (o.sinks[k] ?? 0) * scale, z, r4 * Math.PI * 2, scale, scale, o.tint[0] + (o.tint[1] - o.tint[0]) * r5, r1 * 6.28);
      }
    }
    for (const g of out) PropTiles.shuffle(g, random);
    return out;
  }

  /**
   * An entry's instances split by the variant its prop has (variants wrap round `variants`), keeping their order.
   * @param g The entry's group containing all instances.
   * @param variants The total number of variants the prop has.
   * @returns An array of objects, each containing the data and count for a specific variant.
   */
  static splitVariants(g: EntryTileGroup, variants: number): { data: Float32Array; count: number }[] {
    const n = Math.max(1, variants), counts = new Array<number>(n).fill(0);
    for (let i = 0; i < g.count; i++) counts[g.variants[i] % n]++;
    const out = counts.map((c) => ({ data: new Float32Array(c * INSTANCE_FLOATS), count: 0 }));
    for (let i = 0; i < g.count; i++) {
      const o = out[g.variants[i] % n];
      o.data.set(g.data.subarray(i * INSTANCE_FLOATS, (i + 1) * INSTANCE_FLOATS), o.count++ * INSTANCE_FLOATS);
    }
    return out;
  }

  /**
   * Each entry's fit sampled over the tile (the cover is the slow part), with the painting.
   * @param grid The terrain grid data.
   * @param tx The tile column index.
   * @param tz The tile row index.
   * @param size The tile side length.
   * @param cover Function to calculate layer weights.
   * @param entries The entries to evaluate.
   * @param fallback The fallback layer data.
   * @param o The scattering options.
   * @returns A CoverGrid containing sampled fit data.
   */
  private static sampleFits(
    grid: TerrainGrid, tx: number, tz: number, size: number, cover: (x: number, z: number, out: Float32Array) => Float32Array,
    entries: readonly TerrainPropEntry[], fallback: readonly number[], o: EntryTileOptions,
  ): CoverGrid {
    const n = Math.max(1, Math.ceil(size / 1.2)), gap = size / n;
    const fits = entries.map(() => new Float32Array((n + 1) * (n + 1)));
    const weights = new Float32Array(8), normal = vec3.create();
    const slopes = entries.some((e) => e.slope !== undefined);
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = tx * size + i * gap, z = tz * size + j * gap;
        const h = grid.heightAt(x, z) ?? 0;
        let slope = 0;
        if (slopes) {
          const nn = grid.normalAt(x, z, normal);
          slope = nn ? Math.acos(Math.min(Math.max(nn[1], 0), 1)) * 180 / Math.PI : 0;
        }
        if (o.fill) cover(x, z, weights);
        const painted = grid.plantsAt(x, z, o.channel);
        entries.forEach((e, k) => {
          const fit = o.fill ? PropEntries.fit(e, weights, fallback, h, slope) : 0;
          // Painted in (towards 1, still within the entry's heights and slope) or out by hand.
          const inside = painted > 0 ? PropEntries.fit({ ...e, layers: [] }, FULL, ALL_LAYERS, h, slope) : 1;
          fits[k][j * (n + 1) + i] = painted > 0 ? fit + (inside - fit) * painted : PlantChannels.fit(fit, painted);
        });
      }
    }
    return { n, gap, fits };
  }

  /**
   * An entry's fit between the samples using bilinear interpolation.
   * @param g The CoverGrid containing sampled fits.
   * @param k The index of the entry being queried.
   * @param lx The local X coordinate within the tile.
   * @param lz The local Z coordinate within the tile.
   * @returns The interpolated fit value at the given local coordinates.
   */
  private static readFit(g: CoverGrid, k: number, lx: number, lz: number): number {
    const { n, gap } = g, f = g.fits[k];
    const fx = Math.min(lx / gap, n - 1e-6), fz = Math.min(lz / gap, n - 1e-6);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j, q = j * (n + 1) + i;
    const top = f[q] + (f[q + 1] - f[q]) * u, bottom = f[q + n + 1] + (f[q + n + 2] - f[q + n + 1]) * u;
    return top + (bottom - top) * w;
  }

  /**
   * A random order, so the first n are spread over the whole tile.
   * @param g The EntryTileGroup to shuffle.
   * @param random A function returning a random number between 0 and 1.
   */
  private static shuffle(g: EntryTileGroup, random: () => number): void {
    const tmp = new Float32Array(INSTANCE_FLOATS);
    for (let i = g.count - 1; i > 0; i--) {
      const k = Math.floor(random() * (i + 1));
      tmp.set(g.data.subarray(i * INSTANCE_FLOATS, (i + 1) * INSTANCE_FLOATS));
      g.data.copyWithin(i * INSTANCE_FLOATS, k * INSTANCE_FLOATS, (k + 1) * INSTANCE_FLOATS);
      g.data.set(tmp, k * INSTANCE_FLOATS);
      const v = g.variants[i];
      g.variants[i] = g.variants[k];
      g.variants[k] = v;
    }
  }
}