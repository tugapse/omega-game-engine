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

export function makeBiome(name: string, upTo: number, rules: Partial<TerrainBiome> = {}): TerrainBiome {
  return { name, upTo, trees: 1, grass: 1, ...rules };
}

/** Low plains, hills, mountains and peaks, from the lowest regions of the height noise to the highest. */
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

const smoothstep = (a: number, b: number, x: number) => {
  if (b <= a) return x < a ? 0 : 1;
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** A smooth fractal noise (three octaves, `size` m across), about -0.5 to 0.5 and never clamped. */
export function softNoise(noise: Noise2D, x: number, z: number, size: number, shift = 0): number {
  const f = 1 / Math.max(size, 1);
  const n = noise.get(x * f + 11.3 + shift, z * f - 7.1) + 0.5 * noise.get(x * f * 2 - 3.7, z * f * 2 + 9.2 + shift) + 0.25 * noise.get(x * f * 4 + 1.9, z * f * 4 + 4.4);
  return (n / 1.75) * 0.9;
}

/** The height noise read as 0 (lowest) to 1 (highest) at a point: what picks the biome. */
export function baseValue(noise: Noise2D, x: number, z: number, scale: number): number {
  return Math.min(Math.max(softNoise(noise, x, z, scale) + 0.5, 0), 1);
}

/**
 * Each biome's weight for a base value: bands between the `upTo`s, each fade
 * `blend` wide, summing to 1. `out` has MAX_BIOMES entries (the unused 0).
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

/** A chunk with a biome of its own: its box in terrain space and the biome. */
export interface BiomeOverride { x0: number; z0: number; x1: number; z1: number; biome: number }

/**
 * Lays the chunks' own biomes over weights from the noise: each fills its
 * box and fades out `spread` m around it. Where several reach, they share by
 * how strongly each does.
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

/** A relief's height noise: what it adds to the ground, and the biomes that read it. */
export interface BiomeField {
  /** Metres the height noise adds to the relief at (px, pz), the warped point. */
  add(px: number, pz: number): number;
  /**
   * Fills `out` with the biomes' weights: read from the height noise at the
   * warped point (px, pz), then the chunks' own biomes at the real one (x, z).
   */
  weights(px: number, pz: number, x: number, z: number, out: Float32Array): Float32Array;
}

/** Makes a relief's height noise and biomes for a seed (the relief's), with chunks' own biomes. */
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

/** What a terrain's biome settings are when read back from a save (any bad number or entry is dropped). */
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

/** A deep copy of biome settings (for saving and for history). */
export function cloneBiomeOptions(o: BiomeOptions): BiomeOptions {
  return {
    ...o,
    biomes: o.biomes.map((b) => ({ ...b, layers: b.layers ? [...b.layers] : undefined, color: b.color ? [...b.color] as [number, number, number] : undefined })),
  };
}

/**
 * The biome masks of the layers for the shader: per layer a vec4, 1 where a
 * biome lets the rules place it. All 1 without biomes.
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

/** What biomeCover reads from a terrain (TerrainBehaviour has both). */
export interface BiomeCoverSource {
  layerWeightsAt(x: number, z: number, out: Float32Array): Float32Array;
  plantDensityAt(x: number, z: number, channel: 'trees' | 'grass'): number;
}

/**
 * The layers' weights at a point, thinned by how thick the biomes there let
 * trees or grass grow: what the plants grow by.
 */
export function biomeCover(terrain: BiomeCoverSource, x: number, z: number, out: Float32Array, channel: 'trees' | 'grass'): Float32Array {
  terrain.layerWeightsAt(x, z, out);
  const d = terrain.plantDensityAt(x, z, channel);
  if (d < 1) for (let i = 0; i < out.length; i++) out[i] *= d;
  return out;
}
