// Biomes: a height noise under the relief. A very low-frequency noise is
// added to the relief (its offset plus the noise times its height, never
// clamped), and the biomes only read it: from low (0) to high (1) it picks the
// biome there, which says which layers its rules may place and how many
// plants grow. Biomes never change the height.
// A chunk may also be given a biome of its own, which fills it and fades out
// into its neighbours. Pure TypeScript: the same everywhere, chunks made apart
// join, and it is tested in Node.
import { Noise2D } from './terrain-noise';

/** Most biomes a terrain can have (their weights are one RGBA texel). */
export const MAX_BIOMES = 4;
/** Texels a side of a chunk's biome map (its corners on the chunk's corners). */
export const BIOME_MAP_SIZE = 17;

/**
 * @interface TerrainBiome
 * @description Defines the properties of a specific biome type.
 */
export interface TerrainBiome {
  name: string;
  /** Where it ends on the base (0 lowest to 1 highest). The last one goes to 1 whatever it says. */
  upTo: number;
  /** The layers (indices) its rules may place; absent for all. Layer 0 is under everything anyway. */
  layers?: number[];
  /** How thick trees and grass grow (0 none to 1 as the layers say). */
  trees: number;
  grass: number;
  /** For editors: its colour (0 to 1) on maps. */
  color?: [number, number, number];
}

/**
 * @interface BiomeOptions
 * @description Configuration options for generating terrain biomes.
 */
export interface BiomeOptions {
  /** Metres across the height noise's large regions. */
  scale: number;
  /** Height (m) of the height noise added to the relief: about ±height/2 from its lowest to its highest regions. */
  height: number;
  /** Metres added to the whole relief. */
  offset: number;
  /** The width of the fade between two biomes, on the base (0 to 0.3). */
  blend: number;
  /** How far (m) a chunk's own biome fades out into its neighbours. */
  spread: number;
  biomes: TerrainBiome[];
}

/**
 * @function makeBiome
 * @description Creates a new TerrainBiome instance with default values, allowing overrides.
 * @param {string} name - The name of the biome.
 * @param {number} upTo - The height threshold where this biome ends (0 to 1).
 * @param {Partial<TerrainBiome>} [rules={}] - Optional rules to override default biome properties.
 * @returns {TerrainBiome} The constructed biome object.
 */
export function makeBiome(name: string, upTo: number, rules: Partial<TerrainBiome> = {}): TerrainBiome {
  return { name, upTo, trees: 1, grass: 1, ...rules };
}

/**
 * @function defaultBiomes
 * @description Provides a standard set of biomes ranging from lowlands to peaks based on height noise.
 * @returns {BiomeOptions} The default biome configuration.
 */
export function defaultBiomes(): BiomeOptions {
  return {
    scale: 1600, height: 40, offset: 0, blend: 0.07, spread: 48,
    biomes: [
      makeBiome('Lowlands', 0.35, { trees: 0.35, grass: 1, color: [0.55, 0.72, 0.36] }),
      makeBiome('Hills', 0.6, { trees: 1, grass: 0.8, color: [0.3, 0.55, 0.25] }),
      makeBiome('Mountains', 0.82, { trees: 0.6, grass: 0.4, color: [0.5, 0.45, 0.38] }),
      makeBiome('Peaks', 1, { trees: 0, grass: 0.1, color: [0.88, 0.9, 0.94] }),
    ],
  };
}

/**
 * @function smoothstep
 * @description Calculates a smooth interpolation factor between 0 and 1 based on input x relative to range [a, b].
 * @param {number} a - The start of the range.
 * @param {number} b - The end of the range.
 * @param {number} x - The input value.
 * @returns {number} The smoothed value between 0 and 1.
 */
const smoothstep = (a: number, b: number, x: number) => {
  if (b <= a) return x < a ? 0 : 1;
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * @function softNoise
 * @description Generates a smooth fractal noise value using three octaves. The result is normalized and never clamped.
 * @param {Noise2D} noise - The underlying 2D noise generator.
 * @param {number} x - The X coordinate input.
 * @param {number} z - The Z coordinate input.
 * @param {number} size - The scale parameter for the noise.
 * @param {number} [shift=0] - An optional shift value for the noise.
 * @returns {number} The calculated smooth noise value.
 */
export function softNoise(noise: Noise2D, x: number, z: number, size: number, shift = 0): number {
  const f = 1 / Math.max(size, 1);
  const n = noise.get(x * f + 11.3 + shift, z * f - 7.1) + 0.5 * noise.get(x * f * 2 - 3.7, z * f * 2 + 9.2 + shift) + 0.25 * noise.get(x * f * 4 + 1.9, z * f * 4 + 4.4);
  return (n / 1.75) * 0.9;
}

/**
 * @function baseValue
 * @description Calculates the normalized height value (0 to 1) at a given point using soft noise. This value determines the biome.
 * @param {Noise2D} noise - The underlying 2D noise generator.
 * @param {number} x - The X coordinate input.
 * @param {number} z - The Z coordinate input.
 * @param {number} scale - The scale parameter for the noise.
 * @returns {number} The height value clamped between 0 and 1.
 */
export function baseValue(noise: Noise2D, x: number, z: number, scale: number): number {
  return Math.min(Math.max(softNoise(noise, x, z, scale) + 0.5, 0), 1);
}

/**
 * @function biomeWeightsFromBase
 * @description Calculates the weight for each biome based on the base height value, applying blending between defined biome boundaries.
 * @param {BiomeOptions} o - The biome configuration options.
 * @param {number} base - The normalized height value (0 to 1).
 * @param {Float32Array} [out=new Float32Array(MAX_BIOMES)] - The array to store the resulting biome weights.
 * @returns {Float32Array} The array containing the biome weights.
 */
export function biomeWeightsFromBase(o: BiomeOptions, base: number, out: Float32Array = new Float32Array(MAX_BIOMES)): Float32Array {
  out.fill(0);
  const n = Math.min(o.biomes.length, MAX_BIOMES);
  if (n === 0) return out;
  const half = Math.max(o.blend, 0) / 2;
  let below = 1; // how much of the base is above the previous edge
  for (let k = 0; k < n; k++) {
    const last = k === n - 1;
    const above = last ? 0 : smoothstep(o.biomes[k].upTo - half, o.biomes[k].upTo + half, base);
    out[k] = Math.max(below - above, 0);
    below = above;
  }
  return out;
}

/**
 * @interface BiomeOverride
 * @description Defines a specific area within a chunk that overrides the noise-based biome.
 */
export interface BiomeOverride { x0: number; z0: number; x1: number; z1: number; biome: number }

/**
 * @function applyBiomeOverrides
 * @description Modifies the noise-derived biome weights by blending in the influence of local biome overrides.
 * @param {Float32Array} weights - The initial weights derived from noise.
 * @param {number} x - The X coordinate of the point being evaluated.
 * @param {number} z - The Z coordinate of the point being evaluated.
 * @param {BiomeOverride[]} overrides - An array of biome overrides for the chunk.
 * @param {number} spread - The distance over which the override fades.
 * @returns {Float32Array} The final weights after applying overrides.
 */
export function applyBiomeOverrides(weights: Float32Array, x: number, z: number, overrides: BiomeOverride[], spread: number): Float32Array {
  if (!overrides.length) return weights;
  const reach = new Float32Array(MAX_BIOMES);
  let strongest = 0;
  for (const o of overrides) {
    if (o.biome < 0 || o.biome >= MAX_BIOMES) continue;
    const dx = Math.max(o.x0 - x, 0, x - o.x1), dz = Math.max(o.z0 - z, 0, z - o.z1);
    const d = Math.hypot(dx, dz);
    const r = spread > 0 ? 1 - smoothstep(0, spread, d) : d <= 0 ? 1 : 0;
    if (r > reach[o.biome]) reach[o.biome] = r;
    if (r > strongest) strongest = r;
  }
  if (strongest <= 0) return weights;
  let sum = 0;
  for (let k = 0; k < MAX_BIOMES; k++) sum += reach[k];
  for (let k = 0; k < MAX_BIOMES; k++) weights[k] = weights[k] * (1 - strongest) + strongest * (reach[k] / sum);
  return weights;
}

/**
 * @interface BiomeField
 * @description Defines the interface for a terrain field that calculates height and biome weights at a point.
 */
export interface BiomeField {
  /**
   * @method add
   * @description Calculates the height offset added by the noise at a warped point.
   * @param {number} px - The warped X coordinate.
   * @param {number} pz - The warped Z coordinate.
   * @returns {number} The height offset.
   */
  add(px: number, pz: number): number;
  /**
   * @method weights
   * @description Calculates the biome weights at a point, combining noise-derived weights and chunk overrides.
   * @param {number} px - The warped X coordinate.
   * @param {number} pz - The warped Z coordinate.
   * @param {number} x - The real X coordinate of the chunk.
   * @param {number} z - The real Z coordinate of the chunk.
   * @param {Float32Array} out - The array to store the resulting biome weights.
   * @returns {Float32Array} The array containing the biome weights.
   */
  weights(px: number, pz: number, x: number, z: number, out: Float32Array): Float32Array;
}

/**
 * @function biomeField
 * @description Creates a BiomeField instance, encapsulating the noise generation and biome calculation logic for a given seed and overrides.
 * @param {BiomeOptions} o - The biome configuration options.
 * @param {number} seed - The seed used for noise generation.
 * @param {BiomeOverride[]} [overrides=[]] - Optional biome overrides for the terrain.
 * @returns {BiomeField} An object implementing the BiomeField interface.
 */
export function biomeField(o: BiomeOptions, seed: number, overrides: BiomeOverride[] = []): BiomeField {
  const noise = new Noise2D(seed + 7919);
  return {
    add: (px, pz) => o.offset + softNoise(noise, px, pz, o.scale) * o.height,
    weights(px, pz, x, z, out) {
      biomeWeightsFromBase(o, baseValue(noise, px, pz, o.scale), out);
      return applyBiomeOverrides(out, x, z, overrides, o.spread);
    },
  };
}

/**
 * @function readBiomeOptions
 * @description Parses raw data (e.g., from a save file) into a structured BiomeOptions object, applying defaults for missing or invalid data.
 * @param {unknown} j - The raw data object to parse.
 * @returns {BiomeOptions | null} The parsed BiomeOptions, or null if the input is invalid.
 */
export function readBiomeOptions(j: unknown): BiomeOptions | null {
  if (!j || typeof j !== 'object') return null;
  const s = j as Record<string, unknown>;
  const d = defaultBiomes();
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  const list = Array.isArray(s['biomes']) ? (s['biomes'] as unknown[]) : [];
  const biomes = list.slice(0, MAX_BIOMES).filter((b): b is Record<string, any> => !!b && typeof b === 'object').map((b, k) => makeBiome(
    typeof b['name'] === 'string' ? b['name'] : `Biome ${k + 1}`,
    num(b['upTo'], 1),
    {
      layers: Array.isArray(b['layers']) ? b['layers'].filter((v: unknown) => typeof v === 'number') : undefined,
      trees: num(b['trees'], 1), grass: num(b['grass'], 1),
      color: Array.isArray(b['color']) && b['color'].length === 3 ? [...b['color']] as [number, number, number] : undefined,
    },
  ));
  return {
    scale: num(s['scale'], d.scale), height: num(s['height'], d.height), offset: num(s['offset'], d.offset),
    blend: num(s['blend'], d.blend), spread: num(s['spread'], d.spread), biomes,
  };
}

/**
 * @function cloneBiomeOptions
 * @description Creates a deep copy of the BiomeOptions structure, ensuring mutable nested arrays (like layers and colors) are duplicated.
 * @param {BiomeOptions} o - The biome options to clone.
 * @returns {BiomeOptions} A deep copy of the input options.
 */
export function cloneBiomeOptions(o: BiomeOptions): BiomeOptions {
  return {
    ...o,
    biomes: o.biomes.map((b) => ({ ...b, layers: b.layers ? [...b.layers] : undefined, color: b.color ? [...b.color] as [number, number, number] : undefined })),
  };
}

/**
 * @function packBiomeLayers
 * @description Converts biome layer inclusion rules into a packed array format suitable for shader consumption.
 * @param {BiomeOptions | null | undefined} o - The biome options to pack.
 * @param {number} layerCount - The total number of layers available in the terrain.
 * @param {Float32Array} [out=new Float32Array(8 * 4)] - The output array to store the packed weights.
 * @returns {Float32Array} The packed biome layer mask array.
 */
export function packBiomeLayers(o: BiomeOptions | null | undefined, layerCount: number, out: Float32Array = new Float32Array(8 * 4)): Float32Array {
  out.fill(1);
  if (!o) return out;
  const n = Math.min(o.biomes.length, MAX_BIOMES);
  for (let i = 0; i < Math.min(layerCount, 8); i++) {
    for (let k = 0; k < MAX_BIOMES; k++) {
      const b = k < n ? o.biomes[k] : null;
      out[i * 4 + k] = !b || !b.layers || b.layers.includes(i) ? 1 : 0;
    }
  }
  return out;
}

/**
 * @interface BiomeCoverSource
 * @description Defines the interface for any terrain object that can provide biome-related data (weights and plant density) at a point.
 */
export interface BiomeCoverSource {
  /**
   * @method layerWeightsAt
   * @description Retrieves the layer weights at a specific point.
   * @param {number} x - The X coordinate.
   * @param {number} z - The Z coordinate.
   * @param {Float32Array} out - The array to store the resulting weights.
   * @returns {Float32Array} The weights array.
   */
  layerWeightsAt(x: number, z: number, out: Float32Array): Float32Array;
  /**
   * @method plantDensityAt
   * @description Retrieves the density factor for a specific plant type at a point.
   * @param {number} x - The X coordinate.
   * @param {number} z - The Z coordinate.
   * @param {'trees' | 'grass'} channel - The plant type to query.
   * @returns {number} The density factor (0 to 1).
   */
  plantDensityAt(x: number, z: number, channel: 'trees' | 'grass'): number;
}

/**
 * @function biomeCover
 * @description Calculates the final plant growth factors by multiplying the layer weights by the density factor for the specified plant type.
 * @param {BiomeCoverSource} terrain - The terrain source providing biome data.
 * @param {number} x - The X coordinate.
 * @param {number} z - The Z coordinate.
 * @param {Float32Array} out - The array to store the resulting biome weights (modified by density).
 * @param {'trees' | 'grass'} channel - The plant type whose density should be applied.
 * @returns {Float32Array} The modified weights array.
 */
export function biomeCover(terrain: BiomeCoverSource, x: number, z: number, out: Float32Array, channel: 'trees' | 'grass'): Float32Array {
  terrain.layerWeightsAt(x, z, out);
  const d = terrain.plantDensityAt(x, z, channel);
  if (d < 1) for (let i = 0; i < out.length; i++) out[i] *= d;
  return out;
}