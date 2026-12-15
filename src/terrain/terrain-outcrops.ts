// Rock outcrops: big rocky hills and crags set into the slopes. Each outcrop
// is a cluster of a few large faceted rocks, overlapping and leaning on each
// other, stretched along the hillside and sunk into it, so it reads as the
// hill's bones showing.
//
// Like the grass: only near the camera (square tiles within `radius`, a few
// made a frame, the ones left behind dropped), and only where they are
// painted (the terrain's 'rocks' plant channel) unless `autoFill` lets the
// rules put them over the whole terrain too. Every rock is an instance of a
// few rock meshes (one instanced renderer each for all the tiles), so making
// a tile is only working out numbers. Drawn with the terrain's own shader in
// its cave mode: rock walls and earth on flat tops, from its own layers.
import { vec2, vec3 } from 'gl-matrix';
import { biomeCover } from './terrain-biomes';
import { Camera } from '../entities/camera';
import { Color } from '../core/color';
import { EngineQuality } from '../core/render/engine-quality';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { INSTANCE_FLOATS, packInstance } from '../core/render/instancing';
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { LitMaterial } from '../materials/lit-material';
import { LitShader } from '../shaders/lit-shader';
import { Mesh, MeshData } from '../core/mesh';
import { Noise2D, seededRandom } from './terrain-noise';
import { paintedFit, plantChannelIndex, TerrainChunkData, TerrainGrid } from './terrain-data';
import { SceneEntity } from '../entities/entity';
import { TerrainBehaviour } from './terrain-behaviour';
import { TerrainShader } from './terrain-shader';
import { rockMesh } from './terrain-rock-mesh';
import {
  BUILTIN_PROP, entryFit, makePropDraw, pickEntry, PropDraw, PropLibrary, readPropEntries, TerrainPropEntry, writePropEntries,
} from './terrain-prop-entries';
import { PropSet } from '../props/prop-set';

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
export const ROCKS_CHANNEL = plantChannelIndex('rocks');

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
 * Smoothstep interpolation function.
 * @param a Start value.
 * @param b End value.
 * @param x Input value.
 * @returns The interpolated value between 0 and 1.
 */
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Creates a band function using smoothstep for localized fading.
 * @param v The value to check.
 * @param lo Lower bound of the band.
 * @param hi Upper bound of the band.
 * @param fade The fade width around the bounds.
 * @returns A value between 0 and 1 representing the band presence.
 */
const band = (v: number, lo: number, hi: number, fade: number) => smoothstep(lo - fade, lo + fade, v) * (1 - smoothstep(hi - fade, hi + fade, v));

/**
 * @interface OutcropArea
 * @description Defines a rectangular area in terrain space for outcrop generation.
 */
export interface OutcropArea {
  x: number;
  z: number;
  size: number;
}

/**
 * @function outcropRocks
 * @description Calculates the list of rock instances for a given area based on terrain suitability.
 * @param ground Terrain data providing grid access and cover information.
 * @param area The area (tile or chunk) to generate rocks within.
 * @param variants The number of rock mesh variants available.
 * @param options Configuration options overriding defaults.
 * @returns An array of OutcropRock instances.
 */
export function outcropRocks(ground: OutcropGround, area: OutcropArea | TerrainChunkData, variants: number, options: Partial<OutcropOptions> = {}): OutcropRock[] {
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
      const random = seededRandom((o.seed * 2654435761) ^ (i * 374761393) ^ (j * 668265263));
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
        fit = band(slope, o.slope[0], o.slope[1], 6) * band(h, o.heights[0], o.heights[1], 8);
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
      fit = paintedFit(Math.min(fit, 1) * o.density, c.plantsAtLocal(x - c.originX, z - c.originZ, ROCKS_CHANNEL));
      if (r0 >= fit) continue;
      // Along the hillside: the outcrop's long side runs across the slope.
      const across = Math.atan2(n[0], n[2]) + Math.PI / 2;
      const size = o.size[0] + (o.size[1] - o.size[0]) * Math.pow(random(), 1.6);
      const rocks = 3 + Math.floor(random() * 5);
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
          turn: -across + (random() - 0.5) * 0.6,
          width: w, height: tall,
        });
      }
    }
  }
  return out;
}

/**
 * @function outcropMeshes
 * @description Generates MeshData arrays for all rock mesh variants.
 * @param count The total number of rock variants to generate meshes for.
 * @param uvX The UV coordinate to write into the corner of each mesh (used for cave shader depth).
 * @returns An array of MeshData objects.
 */
export function outcropMeshes(count: number, uvX = 3): MeshData[] {
  return Array.from({ length: Math.max(1, count) }, (_, k) => {
    const m = rockMesh({ seed: 101 + k * 13, detail: 2, lumps: 0.38, chips: 0.14, flatBottom: 0.3, faceted: true });
    const long = 1.2 + (0.6 * k) / Math.max(count - 1, 1);
    const v = m.vertices.map((p) => vec3.fromValues(p[0] * long, p[1], p[2]));
    const n = m.normals.map((q) => vec3.normalize(vec3.create(), vec3.fromValues(q[0] / long, q[1], q[2])));
    const out = new MeshData(v, n, m.vertices.map(() => vec2.fromValues(uvX, 0)), m.indices.slice());
    out.providedNormals = true;
    return out;
  });
}

/**
 * @function outcropInstances
 * @description Packs individual rock instances into Float32Array buffers, grouped by mesh variant.
 * @param rocks An array of OutcropRock instances.
 * @param variants The total number of rock mesh variants.
 * @returns An array of Float32Array buffers, one for each variant.
 */
export function outcropInstances(rocks: OutcropRock[], variants: number): Float32Array[] {
  const counts = new Array(variants).fill(0);
  for (const r of rocks) counts[r.variant]++;
  const out = counts.map((n) => new Float32Array(n * INSTANCE_FLOATS));
  counts.fill(0);
  for (const r of rocks) packInstance(out[r.variant], counts[r.variant]++, r.x, r.y, r.z, r.turn, r.width, r.height, 0.5, 0);
  return out;
}

/**
 * @interface OutcropTile
 * @description Represents a single tile's data for rock outcrops.
 */
interface OutcropTile { key: string; parts: Float32Array[]; rocks: number; props: Map<string, Float32Array> }

/** Outcrop entries that name no layers grow on any. */
const ANY_LAYER = [0, 1, 2, 3, 4, 5, 6, 7];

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
export function outcropEntryInstances(
  rocks: OutcropRock[], entries: TerrainPropEntry[], sets: (PropSet | null)[], ground: OutcropGround, layers: number[], sink: number,
): { builtin: OutcropRock[]; props: Map<string, Float32Array> } {
  const builtin: OutcropRock[] = [], lists = new Map<string, number[]>();
  const cover = new Float32Array(8), normal = vec3.create(), fits = new Float32Array(entries.length);
  const fallback = layers.length ? layers : ANY_LAYER;
  for (const r of rocks) {
    const h = ground.grid.heightAt(r.x, r.z) ?? r.y;
    const n = ground.grid.normalAt(r.x, r.z, normal as any);
    const slope = n ? Math.acos(Math.min(Math.max(n[1], 0), 1)) * 180 / Math.PI : 0;
    ground.cover(r.x, r.z, cover);
    entries.forEach((e, k) => { fits[k] = entryFit(e, cover, fallback, h, slope); });
    const hash = ((Math.sin(r.x * 12.9898 + r.z * 78.233) * 43758.5453) % 1 + 1) % 1;
    const k = pickEntry(fits, entries, hash);
    if (k < 0) continue;
    const set = sets[k];
    if (entries[k].asset.startsWith(BUILTIN_PROP)) { builtin.push(r); continue; }
    if (!set?.lods.length) continue;
    const f = set.header.footprint, [lo, hi] = entries[k].size;
    const s = (r.width / Math.max(f.radius, 0.01)) * (lo + (hi - lo) * ((hash * 7.13) % 1));
    const key = `${k}:${r.variant % set.lods.length}`;
    let list = lists.get(key);
    if (!list) lists.set(key, (list = []));
    list.push(r.x, h - s * f.height * sink, r.z, r.turn, s, s, 0.5, 0);
  }
  const props = new Map<string, Float32Array>();
  for (const [key, list] of lists) props.set(key, new Float32Array(list));
  return { builtin, props };
}

/** How many rock meshes the outcrops are made of. */
const VARIANTS = 6;

/**
 * @class TerrainOutcropsBehaviour
 * @description Manages the generation, rendering, and updating of rocky outcrops on the terrain.
 * It dynamically generates rock instances based on terrain features near the camera.
 */
export class TerrainOutcropsBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainOutcropsBehaviour';

  /**
   * @static
   * @param gl The WebGL2RenderingContext.
   * @returns A new instance of TerrainOutcropsBehaviour.
   */
  static override instanciate(gl: WebGL2RenderingContext): TerrainOutcropsBehaviour {
    return new TerrainOutcropsBehaviour(gl);
  }

  seed = DEFAULT_OUTCROPS.seed;
  density = DEFAULT_OUTCROPS.density;
  cell = DEFAULT_OUTCROPS.cell;
  size: [number, number] = [...DEFAULT_OUTCROPS.size];
  slope: [number, number] = [...DEFAULT_OUTCROPS.slope];
  heights: [number, number] = [...DEFAULT_OUTCROPS.heights];
  layers: number[] = [];
  clusters = DEFAULT_OUTCROPS.clusters;
  sink = DEFAULT_OUTCROPS.sink;
  water: number | null = null;
  /** Also over the whole terrain by the rules (true), or only where painted (false). */
  autoFill = false;
  /** Drawn with the terrain's own rock and earth layers (true) or in a plain colour. */
  terrainTextures = true;
  /** The plain colour (0 to 1). */
  color: [number, number, number] = [0.42, 0.4, 0.37];
  castShadows = true;
  /** Metres from the camera with outcrops (scaled by the quality's grass radius). */
  radius = 250;
  /** A tile's side (m). */
  tile = 128;
  /** Tiles made a frame. */
  perFrame = 2;
  /** Waits for a stroke to end before making the tiles it changed. */
  holdDuringStrokes = true;
  /**
   * The library: baked props (and `builtin:outcrop` for the built-in rocks),
   * each with its own layers, heights, slope, weight and size. When any is
   * enabled each rock goes to one of them; empty keeps the built-in rocks.
   */
  entries: TerrainPropEntry[] = [];

  private readonly tiles = new Map<string, OutcropTile>();
  private library: PropLibrary;
  private readonly propDraws = new Map<string, PropDraw>();
  private propsKey = '';
  private meshes: MeshData[] = [];
  private renderers: { entity: SceneEntity; renderer: InstancedMeshRendererBehaviour }[] = [];
  private looks = '';
  private dirty = false;
  private version = 0;

  /**
   * @constructor
   * @param gl The WebGL2RenderingContext.
   */
  constructor(public gl: WebGL2RenderingContext) {
    super();
    this.library = new PropLibrary(gl);
    this._serializationIgnoreKeys.push('gl', 'tiles', 'meshes', 'renderers', 'looks', 'dirty', 'version', 'library', 'entries', 'propDraws', 'propsKey');
  }

  /**
   * @getter terrain
   * @description Retrieves the parent TerrainBehaviour instance.
   * @returns The TerrainBehaviour or undefined.
   */
  get terrain(): TerrainBehaviour | undefined {
    return this.parent?.getBehaviour(TerrainBehaviour) ?? undefined;
  }

  /**
   * @override toJsonObject
   * @description Serializes the behaviour state to a JSON object.
   * @returns A JsonSerializedData object containing all serializable state.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(), ...this.serializeAutomatically(),
      size: [...this.size], slope: [...this.slope], heights: [...this.heights], layers: [...this.layers], color: [...this.color],
      entries: writePropEntries(this.entries),
    };
  }

  /**
   * @override fromJson
   * @description Deserializes the behaviour state from a JSON object.
   * @param jsonObject The serialized data object.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { size, slope, heights, layers, color, entries, ...rest } = jsonObject as Record<string, any> & JsonSerializedData;
    this.deserializeAutomatically(rest);
    this.entries = readPropEntries(entries);
    const pair = (v: unknown): [number, number] | null => (Array.isArray(v) && v.length === 2 ? [Number(v[0]), Number(v[1])] : null);
    this.size = pair(size) ?? this.size;
    this.slope = pair(slope) ?? this.slope;
    this.heights = pair(heights) ?? this.heights;
    if (Array.isArray(layers)) this.layers = layers.filter((v: unknown) => typeof v === 'number');
    if (Array.isArray(color) && color.length === 3) this.color = [color[0], color[1], color[2]];
  }

  /**
   * @getter count
   * @description Returns the total number of rock instances currently loaded in the tiles near the camera.
   * @returns The total count of rocks.
   */
  get count(): number {
    let n = 0;
    for (const t of this.tiles.values()) n += t.rocks;
    return n;
  }

  /**
   * @method rebuild
   * @description Clears all existing tiles and marks the behaviour as dirty, forcing a regeneration on the next update.
   */
  rebuild(): void {
    this.tiles.clear();
    this.dirty = true;
    this.version++;
  }

  /**
   * @override update
   * @description Updates the behaviour, primarily by calling refresh to manage tile visibility and generation.
   * @param elapsed The time elapsed since the last update.
   */
  override update(elapsed: number): void {
    super.update(elapsed);
    this.refresh();
  }

  /**
   * @method refresh
   * @description Determines which tiles should be visible around the camera, generates new ones if necessary, and cleans up old ones.
   */
  refresh(): void {
    const terrain = this.terrain, scene = this.parent?.scene;
    if (!terrain || !scene) return;
    const eye = Camera.mainCamera?.transform.worldPosition;
    if (!eye) return;
    this.resolveLooks(terrain);
    const local = terrain.toLocal(eye);
    const ground = terrain.grid.heightAt(local[0], local[2]) ?? local[1];
    const above = Math.max(0, local[1] - ground);
    const radius = EngineQuality.scale(this.radius, 'grassRadius');
    const reach = Math.sqrt(Math.max(0, radius * radius - above * above));
    const size = Math.max(this.tile, 16), hold = this.holdDuringStrokes && terrain.history.isOpen;
    const numbers = JSON.stringify([this.seed, this.density, this.cell, this.size, this.slope, this.heights, this.layers, this.clusters, this.sink,
      this.water, this.autoFill, size, this.version, this.libraryKey]);
    // Other entries: the props' renderers are made again.
    if (this.libraryKey !== this.propsKey) {
      this.propsKey = this.libraryKey;
      this.dropPropDraws();
      this.dirty = true;
    }
    const want = new Set<string>();
    let made = 0;
    if (this.density > 0 && reach > 0) {
      const t0x = Math.floor((local[0] - reach) / size), t1x = Math.floor((local[0] + reach) / size);
      const t0z = Math.floor((local[2] - reach) / size), t1z = Math.floor((local[2] + reach) / size);
      const order: [number, number, number][] = [];
      for (let tz = t0z; tz <= t1z; tz++) {
        for (let tx = t0x; tx <= t1x; tx++) {
          const d = Math.hypot((tx + 0.5) * size - local[0], (tz + 0.5) * size - local[2]) - size * 0.7071;
          if (d < reach) order.push([tx, tz, d]);
        }
      }
      order.sort((a, b) => a[2] - b[2]);
      for (const [tx, tz] of order) {
        const versions = this.versions(terrain.grid, tx * size, tz * size, size);
        if (!versions) continue;
        const id = `${tx},${tz}`;
        want.add(id);
        const key = `${versions}|${numbers}`;
        const old = this.tiles.get(id);
        if (old?.key === key || hold || made >= this.perFrame) continue;
        made++;
        this.tiles.set(id, this.make(terrain, { x: tx * size, z: tz * size, size }, key));
        if (old?.rocks || this.tiles.get(id)!.rocks || old?.props.size || this.tiles.get(id)!.props.size) this.dirty = true;
      }
    }
    for (const [id, t] of this.tiles) {
      if (want.has(id)) continue;
      if (t.rocks || t.props.size) this.dirty = true;
      this.tiles.delete(id);
    }
    if (this.dirty) this.upload();
  }

  /**
   * @override destroy
   * @description Cleans up all associated renderers and tiles when the behaviour is destroyed.
   */
  override destroy(): void {
    this.dropRenderers();
    this.dropPropDraws();
    this.tiles.clear();
    super.destroy();
  }

  /**
   * @private
   * @method versions
   * @description Generates a unique string key representing the terrain state within a tile area.
   * @param grid The TerrainGrid instance.
   * @param x The starting X coordinate of the area.
   * @param z The starting Z coordinate of the area.
   * @param size The side length of the area.
   * @returns A string representing the terrain versions, or null if no chunks are found.
   */
  private versions(grid: TerrainGrid, x: number, z: number, size: number): string | null {
    const [c0x, c0z] = grid.cellAt(x, z), [c1x, c1z] = grid.cellAt(x + size - 1e-6, z + size - 1e-6);
    let out = '';
    for (let cz = c0z; cz <= c1z; cz++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const c = grid.get(cx, cz);
        if (c) out += `${cx},${cz}:${c.heightVersion}:${c.splatVersion}:${c.plantsVersion}:${c.biomeVersion};`;
      }
    }
    return out || null;
  }

  /**
   * @private
   * @method make
   * @description Generates the rock instances for a specific tile area.
   * @param terrain The parent TerrainBehaviour.
   * @param area The area definition.
   * @param key The unique key derived from terrain versions and configuration.
   * @returns A new OutcropTile object.
   */
  private make(terrain: TerrainBehaviour, area: OutcropArea, key: string): OutcropTile {
    const ground: OutcropGround = { grid: terrain.grid, cover: (x, z, out) => biomeCover(terrain, x, z, out, 'trees') };
    const enabled = this.entries.filter((e) => e.enabled);
    // With a library, its entries say which layers suit: the rocks are placed over any.
    const rocks = outcropRocks(ground, area, VARIANTS, {
      seed: this.seed, density: this.density, cell: this.cell, size: this.size, slope: this.slope, heights: this.heights,
      layers: enabled.length ? [] : this.layers, clusters: this.clusters, sink: this.sink, water: this.water, fill: this.autoFill,
    });
    if (!enabled.length) return { key, parts: rocks.length ? outcropInstances(rocks, VARIANTS) : [], rocks: rocks.length, props: new Map() };
    const sets = enabled.map((e) => (e.asset.startsWith(BUILTIN_PROP) ? null : this.library.get(e.asset)));
    const { builtin, props } = outcropEntryInstances(rocks, enabled, sets, ground, this.layers, this.sink);
    let count = builtin.length;
    for (const p of props.values()) count += p.length / INSTANCE_FLOATS;
    return { key, parts: builtin.length ? outcropInstances(builtin, VARIANTS) : [], rocks: count, props };
  }

  /**
   * @private
   * @method upload
   * @description Aggregates all rock instances from all active tiles into single buffers and updates the renderers.
   */
  private upload(): void {
    this.dirty = false;
    this.renderers.forEach(({ renderer }, k) => {
      let n = 0;
      for (const t of this.tiles.values()) n += t.parts[k]?.length ?? 0;
      const data = new Float32Array(n);
      let at = 0;
      for (const t of this.tiles.values()) {
        const p = t.parts[k];
        if (p?.length) { data.set(p, at); at += p.length; }
      }
      renderer.setInstances(data, n / INSTANCE_FLOATS);
    });
    this.uploadProps();
  }

  /** The props' instances of every tile, one renderer per entry and variant for them all. */
  private uploadProps(): void {
    const totals = new Map<string, number>();
    for (const t of this.tiles.values()) for (const [key, p] of t.props) totals.set(key, (totals.get(key) ?? 0) + p.length);
    for (const [key, draw] of this.propDraws) {
      if (totals.has(key)) continue;
      this.parent?.scene?.removeEntity(draw.entity);
      draw.entity.transform.setParent(null);
      this.propDraws.delete(key);
    }
    const enabled = this.entries.filter((e) => e.enabled);
    for (const [key, total] of totals) {
      const data = new Float32Array(total);
      let at = 0;
      for (const t of this.tiles.values()) {
        const p = t.props.get(key);
        if (p) { data.set(p, at); at += p.length; }
      }
      let draw = this.propDraws.get(key);
      if (!draw) {
        const [k, variant] = key.split(':').map(Number);
        const set = enabled[k] ? this.library.get(enabled[k].asset) : null;
        if (!set) continue;
        draw = makePropDraw(this.gl, this.parent!, set, variant, data, total / INSTANCE_FLOATS, { name: `Outcrops ${key}`, wind: null, shadows: this.castShadows, lod: 0 });
        this.parent!.scene!.addEntity(draw.entity);
        this.propDraws.set(key, draw);
      } else draw.renderer.setInstances(data, total / INSTANCE_FLOATS);
      draw.count = total / INSTANCE_FLOATS;
    }
  }

  /** Changes with the entries and as their props load: the tiles are made again then. */
  private get libraryKey(): string {
    return this.entries.some((e) => e.enabled) ? `${JSON.stringify(this.entries)}:${this.library.version}` : '';
  }

  private dropPropDraws(): void {
    for (const draw of this.propDraws.values()) {
      this.parent?.scene?.removeEntity(draw.entity);
      draw.entity.transform.setParent(null);
    }
    this.propDraws.clear();
  }

  /**
   * @private
   * @method resolveLooks
   * @description Rebuilds the mesh data and associated renderers if rendering properties (textures, color, shadows) have changed.
   * @param terrain The parent TerrainBehaviour.
   */
  private resolveLooks(terrain: TerrainBehaviour): void {
    const key = JSON.stringify([this.terrainTextures, this.color, this.castShadows]);
    if (key === this.looks && this.renderers.length) return;
    this.looks = key;
    if (!this.meshes.length) this.meshes = outcropMeshes(VARIANTS);
    this.dropRenderers();
    let material: LitMaterial | null = null;
    if (!this.terrainTextures) {
      material = new LitMaterial();
      material.color = new Color(this.color[0], this.color[1], this.color[2], 1);
      material.specularStrength = 0.06;
      material.roughness = 0.9;
    }
    this.renderers = this.meshes.map((mesh, k) => {
      const e = new SceneEntity(`Outcrops ${k}`);
      e.transient = true;
      e.transform.setParent(this.transform);
      const r = new InstancedMeshRendererBehaviour(this.gl);
      r.mesh = new Mesh();
      r.mesh.meshData = mesh;
      if (material) {
        const shader = new LitShader(this.gl, material);
        shader.shareProgram = true;
        r.shader = shader;
      } else {
        const shader = new TerrainShader(this.gl, terrain.material, undefined, true);
        shader.caveDarkness = 0;
        shader.baseY = this.transform.modelMatrix[13];
        r.shader = shader;
      }
      r.castShadows = this.castShadows;
      e.addBehaviour(r);
      this.parent!.scene!.addEntity(e);
      return { entity: e, renderer: r };
    });
    this.dirty = true;
  }

  /**
   * @private
   * @method dropRenderers
   * @description Removes all currently managed renderers and their associated entities from the scene.
   */
  private dropRenderers(): void {
    for (const { entity } of this.renderers) {
      this.parent?.scene?.removeEntity(entity);
      entity.transform.setParent(null);
    }
    this.renderers = [];
  }
}