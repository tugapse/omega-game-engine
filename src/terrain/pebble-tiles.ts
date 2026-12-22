import { vec3 } from 'gl-matrix';
import { INSTANCE_FLOATS, Instancing } from '../core/render/instancing';
import { Noise2D } from './terrain-noise';
import { TerrainBehaviour } from './terrain-behaviour';
import { PropSet } from '../props/prop-set';
import { Smooth } from '../core/smooth';
import { SeededRandom } from '../core/seeded-random';
import { TerrainGrid } from './terrain-data';
import { PlantChannels } from './plant-channels';

/** A stone that collides: a sphere in the terrain's space. */
export interface StoneSphere { x: number; y: number; z: number; r: number }

/**
 * @interface PebbleOptions
 * @description Configuration options for generating pebble instances on the terrain.
 */
export interface PebbleOptions {
  /** @property {number} seed - The random seed used for generation. */
  seed: number;
  /** @property {number} density - Stones per square metre where the ground suits them fully. */
  density: number;
  /** @property {number[]} layers - The layers (indices) they lie on. */
  layers: number[];
  /** @property {[number, number]} size - Smallest and largest dimensions (m across); small ones are the more common. */
  size: [number, number];
  /** @property {number} maxSlope - Steepest ground they lie on (degrees), thinning over the 8° below. */
  maxSlope: number;
  /** @property {number} clusters - Controls clustering behavior (0 an even spread to 1 clear patches). */
  clusters: number;
  /** @property {number | null} water - The water's level (terrain space), or null: none under it. */
  water: number | null;
  /** @property {number} variation - How much lighter or darker each stone is (0 to 1). */
  variation: number;
  /** @property {number} variants - How many rock meshes they are spread over. */
  variants: number;
  /** @property {boolean} fill - Determines if stones are placed where layers say (true), or only where painted (false). */
  fill: boolean;
}

/**
 * @constant {number} STONES_CHANNEL
 * @description The terrain's plant channel index specifically for stones.
 */
export const STONES_CHANNEL = PlantChannels.index('stones');

/**
 * @constant {PebbleOptions} DEFAULT_PEBBLES
 * @description Default configuration settings for pebble generation.
 */
export const DEFAULT_PEBBLES: PebbleOptions = {
  seed: 1, density: 1.2, layers: [], size: [0.06, 0.3], maxSlope: 40, clusters: 0.5, water: null, variation: 0.5, variants: 3, fill: true,
};

/**
 * @interface PebbleGround
 * @description Holds terrain data necessary for pebble placement checks within a tile.
 */
export interface PebbleGround {
  /** @property {TerrainGrid} grid - The terrain grid data structure. */
  grid: TerrainGrid;
  /**
   * @method cover
   * @description Calculates the weight of each layer at a specific terrain-space point, considering biome thinning.
   * @param {number} x - The X coordinate in terrain space.
   * @param {number} z - The Z coordinate in terrain space.
   * @param {Float32Array} out - The array to store the resulting layer weights.
   * @returns {Float32Array} The calculated layer weights.
   */
  cover(x: number, z: number, out: Float32Array): Float32Array;
}

/** Scatters stones over the ground, a tile at a time. */
export class PebbleTiles {
  /**
   * @description Generates the instanced data for pebbles within a specific tile area.
   * @param {PebbleGround} ground - The ground data context for the tile.
   * @param {number} tx - The tile X index.
   * @param {number} tz - The tile Z index.
   * @param {number} size - The side length of the tile in meters.
   * @param {Partial<PebbleOptions>} [options={}] - Optional overrides for default pebble options.
   * @returns {Array<{data: Float32Array; count: number}>} An array where each element contains the instance data and count for one rock variant.
   */
  static create(ground: PebbleGround, tx: number, tz: number, size: number, options: Partial<PebbleOptions> = {}): { data: Float32Array; count: number }[] {
    const o = { ...DEFAULT_PEBBLES, ...options };
    const variants = Math.max(1, Math.round(o.variants));
    const random = SeededRandom.create((o.seed * 2246822519) ^ (tx * 3266489917) ^ (tz * 668265263));
    const patches = new Noise2D(o.seed * 31 + 5);
    const step = 1 / Math.sqrt(Math.max(o.density, 1e-3));
    const cells = Math.max(1, Math.round(size / step));
    const cell = size / cells;
    const out = Array.from({ length: variants }, () => ({ data: new Float32Array(cells * cells * INSTANCE_FLOATS), count: 0 }));
    const weights = new Float32Array(8), normal = vec3.create();
    const [lo, hi] = o.size;
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        // Every candidate draws the same numbers, kept or not.
        const r0 = random(), r1 = random(), r2 = random(), r3 = random(), r4 = random(), r5 = random(), r6 = random(), r7 = random();
        const x = tx * size + (i + r1) * cell, z = tz * size + (j + r2) * cell;
        const [cx, cz] = ground.grid.cellAt(x, z);
        const c = ground.grid.get(cx, cz);
        if (!c || c.holeAtLocal(x - c.originX, z - c.originZ)) continue;
        const h = c.heightAtLocal(x - c.originX, z - c.originZ);
        if (o.water !== null && h < o.water + 0.05) continue;
        const painted = c.plantsAtLocal(x - c.originX, z - c.originZ, STONES_CHANNEL);
        let fit = 0;
        if (o.fill && o.layers.length) {
          ground.cover(x, z, weights);
          for (const l of o.layers) fit += weights[l] ?? 0;
        }
        if (fit <= 0 && painted <= 0) continue;
        const n = ground.grid.normalAt(x, z, normal as any);
        const slope = n ? Math.acos(Math.min(Math.max(n[1], 0), 1)) * 180 / Math.PI : 0;
        const flat = 1 - Smooth.step(o.maxSlope - 8, o.maxSlope, slope);
        fit = Math.min(fit, 1) * flat;
        // Painted in (towards 1, whatever the layers) or out (towards -1) by hand; the slope and the patches still thin them.
        fit = PlantChannels.fit(fit, painted) * (painted > 0 ? flat : 1);
        if (o.clusters > 0) {
          const p = Math.min(Math.max(0.5 + patches.get(x / 9, z / 9) * 1.3, 0), 1);
          fit *= 1 - o.clusters + o.clusters * p * 1.6;
        }
        if (r0 >= Math.min(fit, 1)) continue;
        // Small ones are the more common.
        const across = lo + (hi - lo) * Math.pow(r3, 2.2);
        const tall = across * (0.45 + r4 * 0.35);
        const v = out[Math.min(Math.floor(r5 * variants), variants - 1)];
        // Sunk by a third of its height, so it never floats on a slope.
        Instancing.pack(v.data, v.count++, x, h - tall * 0.3, z, r6 * Math.PI * 2, across, tall, 0.5 + (r7 - 0.5) * o.variation, 0);
      }
    }
    const tmp = new Float32Array(INSTANCE_FLOATS);
    for (const v of out) {
      for (let i = v.count - 1; i > 0; i--) {
        const k = Math.floor(random() * (i + 1));
        tmp.set(v.data.subarray(i * INSTANCE_FLOATS, (i + 1) * INSTANCE_FLOATS));
        v.data.copyWithin(i * INSTANCE_FLOATS, k * INSTANCE_FLOATS, (k + 1) * INSTANCE_FLOATS);
        v.data.set(tmp, k * INSTANCE_FLOATS);
      }
    }
    return out;
  }

  /**
   * The stones of a tile that collide: instances of a prop whose collision is a
   * sphere, at least `collision.minSize` across, as spheres sitting where the
   * stone is (radius from the header, times the instance's scale).
   * @param {PropSet} set - The prop.
   * @param {Float32Array} data - Its packed instances.
   * @param {number} count - How many.
   * @returns {StoneSphere[]} The spheres (none when the prop does not collide as a sphere).
   */
  static spheres(set: PropSet, data: Float32Array, count: number): StoneSphere[] {
    const c = set.header.collision, f = set.header.footprint;
    if (c.kind !== 'sphere' || c.radius <= 0) return [];
    const out: StoneSphere[] = [];
    for (let i = 0; i < count; i++) {
      const k = i * INSTANCE_FLOATS, scale = data[k + 4];
      if (2 * f.radius * scale < c.minSize) continue;
      const r = c.radius * scale;
      out.push({ x: data[k], y: data[k + 1] + Math.max(r, (f.height * scale) / 2), z: data[k + 2], r });
    }
    return out;
  }

  /**
   * @description Determines which terrain layers are suitable for stones based on their ground type.
   * @param {TerrainBehaviour} terrain - The terrain behaviour instance.
   * @returns {number[]} An array of layer indices suitable for stones.
   */
  static stonyLayers(terrain: TerrainBehaviour): number[] {
    return terrain.material.layers.map((l, i) => (['dirt', 'gravel', 'rock'].includes(l.ground) ? i : -1)).filter((i) => i >= 0);
  }
}