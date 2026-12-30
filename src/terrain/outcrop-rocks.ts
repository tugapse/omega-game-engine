import { vec2, vec3 } from 'gl-matrix';
import { INSTANCE_FLOATS, Instancing } from '../core/render/instancing';
import { MeshData } from '../core/mesh';
import { Noise2D } from './terrain-noise';
import { TerrainChunkData, TerrainGrid } from './terrain-data';
import { BUILTIN_PROP, TerrainPropEntry } from './terrain-prop-entries';
import { PropSet } from '../props/prop-set';
import { Smooth } from '../core/smooth';
import { SeededRandom } from '../core/seeded-random';
import { RockMesh } from './terrain-rock-mesh';
import { PropEntries } from './prop-entries';
import { PaintedKinds } from './painted-kinds';
import { PlantChannels } from './plant-channels';

/**
 * @interface OutcropOptions
 * @description Configuration options for generating terrain rock outcrops.
 */
export interface OutcropOptions {
  seed: number;
  /** 0 none to 1 an outcrop wherever the ground suits one. */
  density: number;
  /** Metres between candidates (at most one outcrop each). */
  cell: number;
  /** Smallest and largest outcrop (m across). */
  size: [number, number];
  /** The slopes (degrees) they stand on, fading over 6° at each end. */
  slope: [number, number];
  /** Heights (m, terrain space) they stand at. */
  heights: [number, number];
  /** The layers (indices) they suit; all when empty. */
  layers: number[];
  /** 0 an even spread to 1 in groups (as a large noise says). */
  clusters: number;
  /** How much of each rock is under the ground (0.2 to 0.7). */
  sink: number;
  /** The water's level (terrain space), or null: none under it. */
  water: number | null;
  /** Also where the rules say over the whole terrain (true), or only where painted (false). */
  fill: boolean;
}

/**
 * @constant DEFAULT_OUTCROPS
 * @description Default configuration settings for terrain outcrop generation.
 */
export const DEFAULT_OUTCROPS: OutcropOptions = {
  seed: 1, density: 0.35, cell: 40, size: [8, 30], slope: [18, 55], heights: [-1000, 1000], layers: [], clusters: 0.5, sink: 0.4, water: null, fill: false,
};

/** The terrain's plant channel outcrops are painted on. */
export const ROCKS_CHANNEL = PlantChannels.index('rocks');

/**
 * @interface OutcropRock
 * @description Defines a single rock instance within an outcrop.
 */
export interface OutcropRock {
  variant: number;
  x: number;
  y: number;
  z: number;
  turn: number;
  width: number;
  height: number;
  /** Which one was painted where its outcrop is (PaintedKinds), 0 for any. */
  mark?: number;
}

/**
 * @interface OutcropGround
 * @description Provides terrain data necessary for determining where outcrops can be placed.
 */
export interface OutcropGround {
  grid: TerrainGrid;
  /**
   * @param x X coordinate in terrain space.
   * @param z Z coordinate in terrain space.
   * @param out Output array to store cover data (e.g., biome/plant weights).
   * @returns The output array.
   */
  cover(x: number, z: number, out: Float32Array): Float32Array;
}

/**
 * @interface OutcropArea
 * @description Defines a rectangular area in terrain space for outcrop generation.
 */
export interface OutcropArea {
  x: number;
  z: number;
  size: number;
}

/** Outcrop entries that name no layers grow on any. */
export const ANY_LAYER = [0, 1, 2, 3, 4, 5, 6, 7];

/** Rocks with a size of their own: how close two may stand (a share of their radii), how far down a slope pulls one (on a wall more than half of it stands out) and how much of `sink` they take (shares of their height). */
const APART = 0.5, MOST_SUNK = 0.4, SHALLOW = 0.25;

/** Places groups of rocks on the ground. */
export class OutcropRocks {
  /**
   * @description Calculates the list of rock instances for a given area based on terrain suitability.
   * @param ground Terrain data providing grid access and cover information.
   * @param area The area (tile or chunk) to generate rocks within.
   * @param variants The number of rock mesh variants available.
   * @param options Configuration options overriding defaults.
   * @returns An array of OutcropRock instances.
   */
  static place(ground: OutcropGround, area: OutcropArea | TerrainChunkData, variants: number, options: Partial<OutcropOptions> = {}): OutcropRock[] {
    const a: OutcropArea = 'originX' in area ? { x: area.originX, z: area.originZ, size: area.size } : area;
    const o = { ...DEFAULT_OUTCROPS, ...options };
    const out: OutcropRock[] = [];
    const groups = new Noise2D(o.seed * 17 + 3);
    const weights = new Float32Array(8), normal = vec3.create();
    const cell = Math.max(o.cell, 8);
    const i0 = Math.floor(a.x / cell), i1 = Math.floor((a.x + a.size - 1e-6) / cell);
    const j0 = Math.floor(a.z / cell), j1 = Math.floor((a.z + a.size - 1e-6) / cell);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const random = SeededRandom.create((o.seed * 2654435761) ^ (i * 374761393) ^ (j * 668265263));
        const r0 = random(), x = (i + 0.15 + random() * 0.7) * cell, z = (j + 0.15 + random() * 0.7) * cell;
        // A candidate belongs to the area it stands in.
        if (x < a.x || x >= a.x + a.size || z < a.z || z >= a.z + a.size) continue;
        const [cx, cz] = ground.grid.cellAt(x, z);
        const c = ground.grid.get(cx, cz);
        if (!c || c.holeAtLocal(x - c.originX, z - c.originZ)) continue;
        const h = c.heightAtLocal(x - c.originX, z - c.originZ);
        if (o.water !== null && h < o.water + 1) continue;
        const n = ground.grid.normalAt(x, z, normal as any);
        if (!n) continue;
        const slope = Math.acos(Math.min(Math.max(n[1], 0), 1)) * 180 / Math.PI;
        let fit = 0;
        if (o.fill) {
          fit = Smooth.band(slope, o.slope[0], o.slope[1], 6) * Smooth.band(h, o.heights[0], o.heights[1], 8);
          if (fit > 0 && o.layers.length) {
            ground.cover(x, z, weights);
            let f = 0;
            for (const l of o.layers) f += weights[l] ?? 0;
            fit *= Math.min(f, 1);
          }
          if (fit > 0 && o.clusters > 0) {
            const g = Math.min(Math.max(0.5 + groups.get(x / 260, z / 260) * 1.4, 0), 1);
            fit *= 1 - o.clusters + o.clusters * g * 1.6;
          }
        }
        // Painted in (towards one in every place, whatever the slope, layers and density) or out (towards none) by hand.
        fit = PlantChannels.fit(Math.min(fit, 1) * o.density, c.plantsAtLocal(x - c.originX, z - c.originZ, ROCKS_CHANNEL));
        if (r0 >= fit) continue;
        // Along the hillside: the outcrop's long side runs across the slope (an angle from x towards z).
        const across = Math.atan2(-n[0], n[2]);
        const size = o.size[0] + (o.size[1] - o.size[0]) * Math.pow(random(), 1.6);
        const rocks = 3 + Math.floor(random() * 5), mark = c.plantKindAtLocal(x - c.originX, z - c.originZ, ROCKS_CHANNEL);
        for (let k = 0; k < rocks; k++) {
          // The first rock the biggest, the others smaller around it, spread along the long side.
          const share = k === 0 ? 1 : 0.35 + random() * 0.45;
          const along = (random() - 0.5) * size * 0.8, out2 = (random() - 0.5) * size * 0.3;
          const rx = x + Math.cos(across) * along - Math.sin(across) * out2;
          const rz = z + Math.sin(across) * along + Math.cos(across) * out2;
          const gh = ground.grid.heightAt(rx, rz);
          if (gh === undefined) continue;
          const w = size * share * (0.45 + random() * 0.25), tall = w * (0.55 + random() * 0.45);
          out.push({
            variant: Math.min(Math.floor(random() * variants), variants - 1),
            x: rx, y: gh - tall * (o.sink + random() * 0.1), z: rz,
            turn: across + (random() - 0.5) * 0.6,
            width: w, height: tall, mark,
          });
        }
      }
    }
    return out;
  }

  /**
   * @description Generates MeshData arrays for all rock mesh variants.
   * @param count The total number of rock variants to generate meshes for.
   * @param uvX The UV coordinate to write into the corner of each mesh (used for cave shader depth).
   * @returns An array of MeshData objects.
   */
  static meshes(count: number, uvX = 3): MeshData[] {
    return Array.from({ length: Math.max(1, count) }, (_, k) => {
      const m = RockMesh.create({ seed: 101 + k * 13, detail: 2, lumps: 0.38, chips: 0.14, flatBottom: 0.3, faceted: true });
      const long = 1.2 + (0.6 * k) / Math.max(count - 1, 1);
      const v = m.vertices.map((p) => vec3.fromValues(p[0] * long, p[1], p[2]));
      const n = m.normals.map((q) => vec3.normalize(vec3.create(), vec3.fromValues(q[0] / long, q[1], q[2])));
      const out = new MeshData(v, n, m.vertices.map(() => vec2.fromValues(uvX, 0)), m.indices.slice());
      out.providedNormals = true;
      return out;
    });
  }

  /**
   * @description Packs individual rock instances into Float32Array buffers, grouped by mesh variant.
   * @param rocks An array of OutcropRock instances.
   * @param variants The total number of rock mesh variants.
   * @returns An array of Float32Array buffers, one for each variant.
   */
  static instances(rocks: OutcropRock[], variants: number): Float32Array[] {
    const counts = new Array(variants).fill(0);
    for (const r of rocks) counts[r.variant]++;
    const out = counts.map((n) => new Float32Array(n * INSTANCE_FLOATS));
    counts.fill(0);
    for (const r of rocks) Instancing.pack(out[r.variant], counts[r.variant]++, r.x, r.y, r.z, r.turn, r.width, r.height, 0.5, 0);
    return out;
  }

  /** The lowest ground under something `reach` wide, so that no side of it hangs in the air; at most `most` under `height`. */
  private static seat(grid: TerrainGrid, x: number, z: number, reach: number, height: number, most: number): number {
    let low = height;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) low = Math.min(low, grid.heightAt(x + dx * reach, z + dz * reach) ?? height);
    return Math.max(low, height - most);
  }

  /**
   * Gives each rock of an outcrop to a library entry, by how well its place
   * suits each (layers, heights, slope) times its weight; a rock no entry suits
   * is left out. Built-in entries keep the rock as it is (`props` null).
   * @param rocks The rocks.
   * @param entries The enabled entries.
   * @param sets Each entry's prop (null for built-in ones or still loading).
   * @param ground The terrain's chunks and cover.
   * @param layers The behaviour's layers (entries naming none use them; none: any layer).
   * @param sink How deep the behaviour sinks its rocks (a share of their height).
   * @returns The built-in rocks, and the props' instances by entry and variant (`k:variant`).
   */
  static entryInstances(rocks: OutcropRock[], entries: TerrainPropEntry[], sets: (PropSet | null)[], ground: OutcropGround, layers: number[], sink: number): { builtin: OutcropRock[]; props: Map<string, Float32Array> } {
    const builtin: OutcropRock[] = [], lists = new Map<string, number[]>();
    const cover = new Float32Array(8), normal = vec3.create(), fits = new Float32Array(entries.length);
    const fallback = layers.length ? layers : ANY_LAYER, placed: [number, number, number, number][] = [];
    for (const r of rocks) {
      const h = ground.grid.heightAt(r.x, r.z) ?? r.y;
      const n = ground.grid.normalAt(r.x, r.z, normal as any);
      const slope = n ? Math.acos(Math.min(Math.max(n[1], 0), 1)) * 180 / Math.PI : 0;
      ground.cover(r.x, r.z, cover);
      entries.forEach((e, k) => { fits[k] = PropEntries.fit(e, cover, fallback, h, slope); });
      const hash = ((Math.sin(r.x * 12.9898 + r.z * 78.233) * 43758.5453) % 1 + 1) % 1;
      const only = PaintedKinds.chosen(r.mark ?? 0, entries);
      const k = only >= 0 ? only : PropEntries.pick(fits, entries, hash);
      if (k < 0) continue;
      const set = sets[k];
      if (entries[k].asset.startsWith(BUILTIN_PROP)) { builtin.push(r); continue; }
      if (!set?.lods.length) continue;
      const f = set.header.footprint, { metres } = set.header, [lo, hi] = entries[k].size, size = lo + (hi - lo) * ((hash * 7.13) % 1);
      const s = (metres ? PropEntries.unit(set, metres, 'height') : r.width / Math.max(f.radius, 0.01)) * size;
      let y = h - s * f.height * sink;
      if (metres) {
        // As big as they are, whatever the outcrop: the ones that would stand inside another are left out.
        const reach = s * f.radius;
        // On a wall they stand one over another: how far apart they are counts their height too.
        if (placed.some(([x, ground, z, other]) => Math.hypot(r.x - x, h - ground, r.z - z) < (reach + other) * APART)) continue;
        placed.push([r.x, h, r.z, reach]);
        y = OutcropRocks.seat(ground.grid, r.x, r.z, reach * 0.6, h, s * f.height * MOST_SUNK) - s * (f.sink + f.height * sink * SHALLOW);
      }
      const key = `${k}:${r.variant % set.lods.length}`;
      let list = lists.get(key);
      if (!list) lists.set(key, (list = []));
      list.push(r.x, y, r.z, r.turn, s, s, 0.5, 0);
    }
    const props = new Map<string, Float32Array>();
    for (const [key, list] of lists) props.set(key, new Float32Array(list));
    return { builtin, props };
  }
}
