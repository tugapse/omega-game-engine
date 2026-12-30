/**
 * @file terrain-scatter.ts
 * @description This module handles the procedural scattering of plant species across a terrain chunk.
 * It determines where plants should grow based on terrain features like layer coverage, height, slope,
 * and noise patterns, ensuring consistent results for a given seed.
 */
// Where plants grow on a chunk: one candidate per cell of a jittered grid,
// kept as much as the ground suits a species (the layers it grows on, as the
// rules and the painting lay them; its heights; its slope) and as a large noise
// says woods. Every candidate draws the same random numbers whether it grows or
// not, so the same chunk, seed and numbers always give the same plants, and a
// lower density only takes some away.
import { vec3 } from 'gl-matrix';
import { TerrainChunkData, TerrainGrid } from './terrain-data';
import { Noise2D } from './terrain-noise';
import { Smooth } from '../core/smooth';
import { SeededRandom } from '../core/seeded-random';
import { MarkedKind, PaintedKinds } from './painted-kinds';
import { PlantChannels } from './plant-channels';

/**
 * @interface ScatterSpecies
 * @description Defines the criteria and properties for a specific plant species.
 */
export interface ScatterSpecies extends MarkedKind {
  /** The layers (indices) it grows on: it grows as much as they cover the ground. */
  layers: number[];
  /** How common it is beside the others that could grow there (1 by default). */
  weight?: number;
  /** Heights (m) it grows at; outside them it thins out over `fade` metres. */
  heights?: [number, number];
  fade?: number;
  /** Steepest ground it grows on (degrees), thinning over the 6° below; none by default. */
  maxSlope?: number;
  /** Smallest and largest size, times the species' own (0.75 to 1.25 by default). */
  scale?: [number, number];
  /** How many looks it has (each plant picks one): 1 by default. */
  variants?: number;
}

/**
 * @interface ScatterOptions
 * @description Configuration options for the scattering process.
 */
export interface ScatterOptions {
  seed: number;
  /** 0 none to 1 the most. */
  density: number;
  /** Metres between candidates. */
  cell: number;
  /** The water's level, or null: nothing grows under it or on the shore. */
  water: number | null;
  /** How far above the water nothing grows (m). */
  shore: number;
  /** Metres across the woods' noise (0 for an even spread). */
  woods: number;
  /** 0 to 1: how many plants grow out in the open, between the woods. */
  open: number;
  /** Grow wherever the layers suit (true), or only where trees are painted in (false). */
  fill: boolean;
}

/**
 * @constant DEFAULT_SCATTER
 * @description Default configuration settings for scattering plants.
 */
export const DEFAULT_SCATTER: ScatterOptions = { seed: 1, density: 0.5, cell: 6, water: null, shore: 0.6, woods: 110, open: 0.12, fill: true };

/**
 * @interface ScatterItem
 * @description Represents a single instance of a plant placed on the terrain.
 */
export interface ScatterItem {
  /** Terrain space: where it stands on the ground. */
  x: number; y: number; z: number;
  /** Index into the species. */
  species: number;
  /** Times the species' size. */
  scale: number;
  /** Turn about y (radians). */
  turn: number;
  variant: number;
}

/**
 * @type {LayerCover}
 * @description A function type that calculates the coverage of terrain layers at a specific point.
 * @param {number} x The X coordinate.
 * @param {number} z The Z coordinate.
 * @param {Float32Array} out The array to store the resulting layer cover values.
 * @returns {Float32Array} The calculated layer cover values.
 */
export type LayerCover = (x: number, z: number, out: Float32Array) => Float32Array;

/** Scatters trees over a chunk. */
export class TerrainScatter {
  /**
   * @description Calculates how well a given species fits the terrain conditions at a point.
   * @param {ScatterSpecies} s The species definition.
   * @param {Float32Array} cover The terrain layer coverage data.
   * @param {number} h The terrain height.
   * @param {number} slope The terrain slope in degrees.
   * @returns {number} The fit score, clamped between 0 and 1.
   */
  static fit(s: ScatterSpecies, cover: Float32Array, h: number, slope: number): number {
    let fit = 0;
    for (const l of s.layers) fit += cover[l] ?? 0;
    if (s.heights) {
      const f = s.fade ?? 8;
      fit *= Smooth.step(s.heights[0] - f, s.heights[0] + f, h) * (1 - Smooth.step(s.heights[1] - f, s.heights[1] + f, h));
    }
    if (s.maxSlope !== undefined) fit *= 1 - Smooth.step(s.maxSlope - 6, s.maxSlope, slope);
    return Math.min(fit, 1);
  }

  /**
   * @function scatter
   * @description Generates an array of plant instances scattered across a terrain chunk based on defined species and options.
   * @param {TerrainGrid} grid The global terrain grid structure.
   * @param {TerrainChunkData} c The data specific to the current terrain chunk.
   * @param {ScatterSpecies[]} species An array of all available species definitions.
   * @param {LayerCover} cover A function to retrieve layer coverage at any point.
   * @param {Partial<ScatterOptions>} [options={}] Optional overrides for default scattering options.
   * @returns {ScatterItem[]} An array of placed plant items.
   */
  static place(grid: TerrainGrid, c: TerrainChunkData, species: ScatterSpecies[], cover: LayerCover, options: Partial<ScatterOptions> = {}): ScatterItem[] {
    const o = { ...DEFAULT_SCATTER, ...options };
    const items: ScatterItem[] = [];
    if (o.density <= 0 || !species.length) return items;
    const random = SeededRandom.create((o.seed * 73856093) ^ (c.cx * 19349663) ^ (c.cz * 83492791));
    const woods = new Noise2D(o.seed + 501);
    const cells = Math.floor(c.size / o.cell);
    const normal = vec3.create(), weights = new Float32Array(8), fits = new Float32Array(species.length);
    // Ground that suits every species' layers fully: where trees are painted in.
    const full = new Float32Array(8).fill(1);
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const r0 = random(), r1 = random(), r2 = random(), r3 = random(), r4 = random(), r5 = random(), r6 = random();
        const x = c.originX + (i + 0.1 + r1 * 0.8) * o.cell;
        const z = c.originZ + (j + 0.1 + r2 * 0.8) * o.cell;
        if (c.holeAtLocal(x - c.originX, z - c.originZ)) continue;
        const h = c.heightAtLocal(x - c.originX, z - c.originZ);
        if (o.water !== null && h < o.water + o.shore) continue;
        const n = grid.normalAt(x, z, normal);
        const slope = n ? Math.acos(Math.min(Math.max(n[1], 0), 1)) * 180 / Math.PI : 0;
        cover(x, z, weights);
        // Trees painted in (towards 1) or out (towards -1) over what the layers give.
        const painted = c.plantsAtLocal(x - c.originX, z - c.originZ, 0);
        const only = painted > 0 ? PaintedKinds.chosen(c.plantKindAtLocal(x - c.originX, z - c.originZ, 0), species) : -1;
        let best = 0, total = 0;
        species.forEach((s, k) => {
          const fit = o.fill ? TerrainScatter.fit(s, weights, h, slope) : 0;
          fits[k] = painted < 0 ? fit * (1 + painted) : painted > 0 ? fit + (TerrainScatter.fit(s, full, h, slope) - fit) * painted : fit;
          best = Math.max(best, fits[k]);
          total += fits[k] * (s.weight ?? 1);
        });
        // One painted by itself: only that one, whatever the ground is.
        if (only >= 0) best = total = fits[only] = painted;
        if (total <= 0) continue;
        const wild = o.woods > 0 ? o.open + (1 - o.open) * Smooth.step(-0.1, 0.35, woods.get(x / o.woods, z / o.woods)) : 1;
        // Painted-in trees are a wood of their own.
        const wood = painted > 0 ? PlantChannels.fit(wild, painted) : wild;
        if (r0 >= best * wood * o.density * 1.6) continue;
        // Which species: by how well each fits, times how common it is.
        let pick = r3 * total, k = Math.max(only, 0);
        if (only < 0) for (; k < species.length - 1; k++) {
          pick -= fits[k] * (species[k].weight ?? 1);
          if (pick < 0) break;
        }
        const s = species[k], [lo, hi] = s.scale ?? [0.75, 1.25];
        items.push({
          x, y: h, z,
          species: k,
          // Smaller where the ground suits it less: a treeline, not a wall.
          scale: (lo + (hi - lo) * r4) * (0.65 + 0.35 * Math.min(fits[k] * 1.4, 1)),
          turn: r5 * Math.PI * 2,
          variant: Math.floor(r6 * (s.variants ?? 1)),
        });
      }
    }
    return items;
  }
}

