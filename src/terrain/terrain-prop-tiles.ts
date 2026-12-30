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
import { PaintedKinds } from './painted-kinds';
import { PlantChannels } from './plant-channels';
import { PropEntries } from './prop-entries';

/** How a tile is scattered. */
export interface EntryTileOptions {
  seed: number;
  /** Candidates per square metre. */
  density: number;
  /** The water's level or null: nothing under it (nor within `shore` above it). */
  water: number | null;
  shore: number;
  /** Grow where the layers suit (true), or only where painted in (false). */
  fill: boolean;
  /** The plant channel painted in or out by hand. */
  channel: number;
  /** 0 to 1: how much the details gather in patches. */
  clusters: number;
  /** Small ones the more common (stones), or sizes spread evenly (grass). */
  smallMostly: boolean;
  /** Tint range (0.5 = as is). */
  tint: [number, number];
  /** Per entry: metres to sink at scale 1 (the prop's footprint), 0 when unknown. */
  sinks: number[];
}

/** One entry's instances on a tile. */
export interface EntryTileGroup {
  data: Float32Array;
  count: number;
  /** Each instance's variant (0 to ENTRY_VARIANTS - 1). */
  variants: Uint8Array;
}

/** The layers' weights, sampled every metre or so over a tile and read between the samples. */
interface CoverGrid { n: number; gap: number; fits: Float32Array[] }

/** Where an entry is painted in its layers do not matter: one layer, fully covering. */
const ALL_LAYERS = [0];
const FULL = new Float32Array(8).fill(1);

/** Scatters the props of a library over the ground, a tile at a time. */
export class PropTiles {
  /**
   * Scatters a tile for a library of entries.
   * @param grid The terrain's chunks.
   * @param tx The tile's column.
   * @param tz The tile's row.
   * @param size The tile's side (m).
   * @param cover The layers' weights at a place (8).
   * @param entries The enabled entries.
   * @param fallback The layers of entries that name none.
   * @param options How to scatter.
   * @returns One group per entry.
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
        // Between the samples a little is left outside what was painted.
        if (!o.fill && grid.plantsAt(x, z, o.channel) <= 0) continue;
        const only = PaintedKinds.chosen(grid.plantKindAt(x, z, o.channel), entries);
        let best = 0;
        for (let k = 0; k < entries.length; k++) best = Math.max(best, (fits[k] = PropTiles.readFit(grid2, k, (i + r1) * cell, (j + r2) * cell)));
        // One painted by itself: only that one, whatever the ground is.
        if (only >= 0) best = fits[only] = grid.plantsAt(x, z, o.channel);
        if (best <= 0) continue;
        let keep = best;
        if (o.clusters > 0) keep *= 1 - o.clusters + o.clusters * Smooth.clamp01(0.5 + patches.get(x / 9, z / 9) * 1.3) * 1.6;
        if (r0 >= keep * 1.15) continue;
        const k = only >= 0 ? only : PropEntries.pick(fits, entries, r6);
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
   * @param g The entry's group.
   * @param variants How many variants the prop has.
   * @returns The instances of each variant.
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

  /** An entry's fit between the samples. */
  private static readFit(g: CoverGrid, k: number, lx: number, lz: number): number {
    const { n, gap } = g, f = g.fits[k];
    const fx = Math.min(lx / gap, n - 1e-6), fz = Math.min(lz / gap, n - 1e-6);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, w = fz - j, q = j * (n + 1) + i;
    const top = f[q] + (f[q + 1] - f[q]) * u, bottom = f[q + n + 1] + (f[q + n + 2] - f[q + n + 1]) * u;
    return top + (bottom - top) * w;
  }

  /** A random order, so the first n are spread over the whole tile. */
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

