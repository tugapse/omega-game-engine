// Grass on a terrain: tufts of low-poly blades drawn as instances, only near
// the camera. The ground is cut into square tiles; the tiles within `radius`
// get their tufts (where the grass layers cover the ground, as the rules and
// the painting lay them), drawn by one instanced renderer each, and fewer of
// them further out: a tile's tufts are in a random order, so drawing the first
// ones thins it evenly. Tiles are made as the camera comes near and dropped as
// it goes; a tile is made again when its chunk's heights or painting change.
import { vec2, vec3 } from 'gl-matrix';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Color } from '../core/color';
import { Mesh, MeshData } from '../core/mesh';
import { INSTANCE_FLOATS, packInstance } from '../core/render/instancing';
import { EngineQuality, TerrainQuality } from '../core/render/engine-quality';
import { Camera } from '../entities/camera';
import { SceneEntity } from '../entities/entity';
import { LitMaterial } from '../materials/lit-material';
import { LitShader } from '../shaders/lit-shader';
import { TerrainBehaviour } from './terrain-behaviour';
import { biomeCover } from './terrain-biomes';
import { paintedFit, plantChannelIndex, TerrainGrid } from './terrain-data';
import {
  BUILTIN_PROP, makePropDraw, PropDraw, PropLibrary, readPropEntries, setPropLod, TerrainPropEntry, writePropEntries, propUnit, scaledEntry,
} from './terrain-prop-entries';
import { entryTile, splitVariants } from './terrain-prop-tiles';
import { Noise2D, seededRandom } from './terrain-noise';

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

/**
 * A tuft of blades in tuft units: about 1 high, within 1 of the middle. Each
 * blade tapers to a point and bends outwards (and down again with `droop`);
 * uv v goes from 0 at the foot to 1 at the tip (for the wind and the shading).
 * The normals lean up, so the blades light like the ground they grow on.
 * `grassTuft(blades, segments, seed)` still works.
 * @param options Configuration options for the tuft shape.
 * @param segmentsArg Optional segment count, overrides options.segments.
 * @param seedArg Optional seed, overrides options.seed.
 * @returns {MeshData} The mesh data representing the grass tuft.
 */
export function grassTuft(options: GrassTuftOptions | number = {}, segmentsArg?: number, seedArg?: number): MeshData {
  const o = typeof options === 'number'
    ? { ...DEFAULT_TUFT, blades: options, segments: segmentsArg ?? DEFAULT_TUFT.segments, seed: seedArg ?? DEFAULT_TUFT.seed }
    : { ...DEFAULT_TUFT, ...options };
  const blades = Math.max(1, Math.round(o.blades)), segments = Math.min(6, Math.max(2, Math.round(o.segments)));
  const random = seededRandom(o.seed);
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

/** A kind of grass: its tuft's shape, its size, its colours and its share where kinds mix. */
export interface GrassKind {
  name: string;
  tuft: GrassTuftOptions;
  /** A tuft's height and width (m). */
  height: number;
  width: number;
  /** The blades' colour (0 to 1). */
  color: [number, number, number];
  /** How much darker the foot is (0 to 1). */
  tipShade: number;
  /** A colour the tips turn towards, and how much (0 none). */
  tipColor: [number, number, number];
  tipAmount: number;
  /** Its share beside the other kinds (any positive number). */
  weight: number;
}

/** Ready-made kinds of grass presets. */
export const GRASS_PRESETS: GrassKind[] = [
  { name: 'Meadow', tuft: { ...DEFAULT_TUFT }, height: 0.45, width: 0.3, color: [0.36, 0.56, 0.2], tipShade: 0.55, tipColor: [0.75, 0.85, 0.4], tipAmount: 0.15, weight: 1 },
  { name: 'Dry', tuft: { ...DEFAULT_TUFT, blades: 7, lean: 0.5, droop: 0.35, bladeWidth: 0.09 }, height: 0.6, width: 0.32, color: [0.55, 0.52, 0.25], tipShade: 0.45, tipColor: [0.92, 0.82, 0.5], tipAmount: 0.6, weight: 1 },
  { name: 'Moss', tuft: { ...DEFAULT_TUFT, blades: 9, spread: 1, lean: 0.9, bladeWidth: 0.22, heightVariation: 0.6, segments: 2 }, height: 0.12, width: 0.35, color: [0.2, 0.38, 0.14], tipShade: 0.4, tipColor: [0.45, 0.6, 0.2], tipAmount: 0.3, weight: 1 },
  { name: 'Rushes', tuft: { ...DEFAULT_TUFT, blades: 4, spread: 0.3, lean: 0.15, bladeWidth: 0.07, heightVariation: 0.2, segments: 4 }, height: 1.1, width: 0.25, color: [0.27, 0.45, 0.2], tipShade: 0.5, tipColor: [0.6, 0.5, 0.3], tipAmount: 0.4, weight: 1 },
  { name: 'Autumn', tuft: { ...DEFAULT_TUFT, blades: 6, droop: 0.5, lean: 0.8 }, height: 0.4, width: 0.32, color: [0.62, 0.4, 0.16], tipShade: 0.5, tipColor: [0.85, 0.3, 0.12], tipAmount: 0.5, weight: 1 },
];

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
  /** Grow on the grass layers (true), or only where grass is painted in (false). */
  fill: boolean;
}

/** Default options for grass generation. */
export const DEFAULT_GRASS: GrassOptions = { seed: 1, density: 2.5, layers: [0], height: 0.45, width: 0.3, water: null, fill: true };

/** Each layer's weight (0 to 1) at a terrain-space point. */
export type GrassCover = (x: number, z: number, out: Float32Array) => Float32Array;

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
export function grassTile(grid: TerrainGrid, tx: number, tz: number, size: number, cover: GrassCover, options: Partial<GrassOptions> = {}): { data: Float32Array; count: number } {
  const o = { ...DEFAULT_GRASS, ...options };
  const random = seededRandom((o.seed * 2654435761) ^ (tx * 19349663) ^ (tz * 83492791));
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
      fits[j * (n + 1) + i] = paintedFit(Math.min(f, 1), grid.plantsAt(tx * size + i * gap, tz * size + j * gap, 1));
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
      const fit = fitAt((i + r1) * cell, (j + r2) * cell);
      if (r0 >= fit * 1.15) continue;
      const scale = (0.7 + r3 * 0.6) * (0.6 + 0.4 * Math.min(fit * 1.3, 1));
      packInstance(data, count++, x, h - 0.03, z, r4 * Math.PI * 2, o.width * scale, o.height * scale, 0.35 + r5 * 0.3, r1 * 6.28);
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

/**
 * How much of a tile's grass to draw at a distance: all near, thinning to `far` at the edge, none beyond.
 * @param distance The distance from the camera/center.
 * @param radius The maximum radius where grass is visible.
 * @param far The falloff factor at the edge (default 0.15).
 * @returns {number} The falloff multiplier (0 to 1).
 */
export function grassFalloff(distance: number, radius: number, far = 0.15): number {
  if (distance >= radius) return 0;
  const t = Math.max(0, (distance - radius * 0.35) / (radius * 0.65));
  return 1 - (1 - far) * t * t * (3 - 2 * t);
}

/**
 * Splits a tile's tufts (packed with height and width 1) among kinds: each
 * tuft picks one by the kinds' weights, in patches as large noises say
 * (`patches` 0 for an even mix, 1 for clear patches), and is scaled to its
 * kind's size. The tufts keep their random order within each kind.
 * @param data The packed instance data from grassTile.
 * @param count The total number of tufts in the data.
 * @param kinds Array of GrassKind definitions to split among.
 * @param seed The seed for noise generation.
 * @param patches Controls patchiness (0=even mix, 1=clear patches).
 * @returns {Array<{ data: Float32Array; count: number }>} An array where each element contains the data and count for one grass kind.
 */
export function splitGrass(data: Float32Array, count: number, kinds: { weight: number; height: number; width: number }[], seed = 1, patches = 0.7): { data: Float32Array; count: number }[] {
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
    if (total <= 0) { k = 0; } else for (; k < kinds.length - 1; k++) { pick -= shares[k]; if (pick < 0) break; }
    const o = out[k], k1 = o.count * INSTANCE_FLOATS;
    o.data.set(data.subarray(k0, k0 + INSTANCE_FLOATS), k1);
    o.data[k1 + 4] *= kinds[k].width;
    o.data[k1 + 5] *= kinds[k].height;
    o.count++;
  }
  return out;
}

/** A kind ready to draw. */
interface DrawnKind { mesh: MeshData; material: LitMaterial; height: number; width: number; tipShade: number; tipColor: [number, number, number, number]; weight: number }

/** A structure holding the key and the parts (entities/renderers) of a grass tile. */
interface GrassTile { key: string; parts: { entity: SceneEntity; renderer: InstancedMeshRendererBehaviour; count: number; draw?: PropDraw }[] }

/** The plant channel painted grass lives in. */
export const GRASS_CHANNEL = plantChannelIndex('grass');

/**
 * TerrainGrassBehaviour manages the rendering and placement of grass tufts across the terrain tiles.
 * It dynamically generates, updates, and removes grass tiles based on camera proximity and terrain changes.
 * @extends EntityBehaviour
 */
export class TerrainGrassBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainGrassBehaviour';

  /**
   * Factory method to instantiate TerrainGrassBehaviour.
   * @param gl The WebGL2RenderingContext.
   * @returns {TerrainGrassBehaviour} A new instance of TerrainGrassBehaviour.
   */
  static override instanciate(gl: WebGL2RenderingContext): TerrainGrassBehaviour {
    return new TerrainGrassBehaviour(gl);
  }

  seed = DEFAULT_GRASS.seed;
  /** Tufts a square metre where grass covers the ground fully (0 for none). */
  density = DEFAULT_GRASS.density;
  layers = [...DEFAULT_GRASS.layers];
  height = DEFAULT_GRASS.height;
  width = DEFAULT_GRASS.width;
  water: number | null = null;
  /** Grow on the grass layers by themselves (true), or only where grass is painted in (false). */
  autoFill = true;
  /** Metres from the camera with grass; it thins out towards it. */
  radius = 60;
  /** A tile's side (m). */
  tile = 16;
  /** Tiles made a frame. */
  perFrame = 1;
  /** Direction (x, z), strength (m at the tip) and speed. Set before the first tiles are made. */
  wind: [number, number, number, number] = [0.8, 0.6, 0.12, 1.6];
  /** How much darker the foot of a blade is than its tip. */
  tipShade = 0.55;
  /** Kinds of grass mixed in patches (copied when the tiles are made: change it and the tiles follow). */
  kinds: GrassKind[] = [];
  /** 0 an even mix of the kinds, 1 clear patches of each. */
  patches = 0.7;
  /** Waits for a stroke to end before making the tiles it changed. */
  holdDuringStrokes = true;
  /** Where the grass is centred (world space); the main camera when null. */
  center: vec3 | null = null;
  material: LitMaterial;
  mesh: MeshData;
  /**
   * The library: baked props (and `builtin:<kind name>` for the built-in
   * tufts), each with its own layers, heights, slope, weight and size. When
   * any is enabled it replaces the kinds; empty keeps them (older scenes).
   */
  entries: TerrainPropEntry[] = [];
  private library: PropLibrary;

  private readonly tiles = new Map<string, GrassTile>();
  private version = 0;
  private drawnKinds: DrawnKind[] = [];
  private kindsKey = '';

  /**
   * Constructs the TerrainGrassBehaviour.
   * @param gl The WebGL2RenderingContext.
   */
  constructor(public gl: WebGL2RenderingContext) {
    super();
    this.material = new LitMaterial();
    this.material.color = new Color(0.36, 0.56, 0.2, 1);
    this.material.specularStrength = 0.05;
    this.material.roughness = 0.9;
    this.mesh = grassTuft();
    this.library = new PropLibrary(gl);
    this._serializationIgnoreKeys.push('gl', 'tiles', 'version', 'material', 'mesh', 'center', 'drawnKinds', 'kindsKey', 'library', 'entries');
  }

  /**
   * Gets the parent TerrainBehaviour instance, if available.
   * @returns {TerrainBehaviour | undefined} The terrain behaviour or undefined.
   */
  get terrain(): TerrainBehaviour | undefined {
    return this.parent?.getBehaviour(TerrainBehaviour) ?? undefined;
  }

  /**
   * Serializes the entity state to JSON, including custom properties like kinds and wind.
   * @returns {JsonSerializedData} The serialized data structure.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(),
      ...this.serializeAutomatically(),
      kinds: structuredClone(this.kinds),
      entries: writePropEntries(this.entries),
      layers: [...this.layers],
      wind: [...this.wind],
    };
  }

  /**
   * Deserializes the entity state from JSON, restoring custom properties.
   * @param jsonObject The JSON data to load from.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { kinds, layers, wind, entries, ...rest } = jsonObject as { kinds?: GrassKind[]; layers?: number[]; wind?: number[]; entries?: unknown } & JsonSerializedData;
    this.deserializeAutomatically(rest);
    this.entries = readPropEntries(entries);
    if (Array.isArray(kinds)) this.kinds = structuredClone(kinds);
    if (Array.isArray(layers)) this.layers = [...layers];
    if (Array.isArray(wind) && wind.length === 4) this.wind = [wind[0], wind[1], wind[2], wind[3]];
  }

  /**
   * Gets the total number of grass tufts currently drawn across all tiles.
   * @returns {number} The total count of drawn instances.
   */
  get drawn(): number {
    let n = 0;
    for (const t of this.tiles.values()) for (const p of t.parts) n += p.renderer.instancesDrawn;
    return n;
  }

  /**
   * Applies terrain quality settings to adjust grass rendering parameters (radius and density).
   * @param q The TerrainQuality object containing quality settings.
   */
  applyTerrainQuality(q: TerrainQuality): void {
    this.radius = q.grassRadius;
    this.density = q.grassDensity;
  }

  /**
   * Forces a complete rebuild of all grass tiles, typically called when core parameters change (mesh, material, wind).
   */
  rebuild(): void {
    for (const t of this.tiles.values()) this.drop(t);
    this.tiles.clear();
    this.version++;
  }

  /**
   * Updates the behaviour, refreshing the grass rendering based on current state.
   * @param elapsed The time elapsed since the last frame.
   */
  override update(elapsed: number): void {
    super.update(elapsed);
    this.refresh();
  }

  /**
   * Manages the lifecycle of grass tiles: creating new ones near the camera, thinning existing ones, and dropping those outside the view.
   */
  refresh(): void {
    const terrain = this.terrain, scene = this.parent?.scene;
    if (!terrain || !scene) return;
    const eye = this.center ?? Camera.mainCamera?.transform.worldPosition;
    if (!eye) return;
    this.resolveKinds();
    const local = terrain.toLocal(eye);
    const ground = terrain.grid.heightAt(local[0], local[2]) ?? local[1];
    // From high above, the grass is out of reach horizontally too.
    const above = Math.max(0, local[1] - ground);
    // The host's multipliers: a new density changes the tiles' key, so they are made again, `perFrame` a frame.
    const radius = EngineQuality.scale(this.radius, 'grassRadius');
    const density = EngineQuality.scale(this.density, 'grassDensity');
    const reach = Math.sqrt(Math.max(0, radius * radius - above * above));
    const size = this.tile, hold = this.holdDuringStrokes && terrain.history.isOpen;
    const numbers = `${this.seed}:${density}:${this.layers.join(',')}:${this.height}:${this.width}:${this.water}:${this.autoFill}:${this.version}:${this.kindsKey}:${this.libraryKey}`;
    const want = new Set<string>();
    let made = 0;
    if (density > 0 && reach > 0) {
      const t0x = Math.floor((local[0] - reach) / size), t1x = Math.floor((local[0] + reach) / size);
      const t0z = Math.floor((local[2] - reach) / size), t1z = Math.floor((local[2] + reach) / size);
      // Nearest tiles first.
      const order: [number, number, number][] = [];
      for (let tz = t0z; tz <= t1z; tz++) {
        for (let tx = t0x; tx <= t1x; tx++) {
          const d = Math.hypot((tx + 0.5) * size - local[0], (tz + 0.5) * size - local[2]) - size * 0.7071;
          if (d < reach) order.push([tx, tz, Math.max(0, d)]);
        }
      }
      order.sort((a, b) => a[2] - b[2]);
      for (const [tx, tz, d] of order) {
        const id = `${tx},${tz}`;
        const [cx, cz] = terrain.grid.cellAt((tx + 0.5) * size, (tz + 0.5) * size);
        const chunk = terrain.grid.get(cx, cz);
        if (!chunk) continue;
        want.add(id);
        const key = `${chunk.heightVersion}:${chunk.splatVersion}:${chunk.plantsVersion}:${chunk.biomeVersion}:${numbers}`;
        let tile = this.tiles.get(id);
        if ((!tile || tile.key !== key) && !hold && made < this.perFrame) {
          made++;
          if (tile) this.drop(tile);
          tile = this.make(terrain, tx, tz, key, density);
          this.tiles.set(id, tile);
        }
        if (tile) {
          const f = grassFalloff(Math.hypot(d, above), radius);
          for (const p of tile.parts) {
            p.renderer.drawCount = Math.round(p.count * f);
            if (p.draw) setPropLod(this.gl, p.draw, Math.hypot(d, above));
          }
        }
      }
    }
    for (const [id, t] of this.tiles) {
      if (want.has(id)) continue;
      this.drop(t);
      this.tiles.delete(id);
    }
  }

  /**
   * Cleans up all associated grass tiles and entities when the behaviour is destroyed.
   */
  override destroy(): void {
    for (const t of this.tiles.values()) this.drop(t);
    this.tiles.clear();
    super.destroy();
  }

  /**
   * Recalculates the set of drawable grass kinds based on current configuration (kinds, patches, etc.).
   * This is called before rendering to ensure the correct meshes and materials are prepared.
   */
  private resolveKinds(): void {
    const key = JSON.stringify([this.kinds, this.patches, this.tipShade, this.height, this.width]);
    if (key === this.kindsKey && this.drawnKinds.length) return;
    this.kindsKey = key;
    if (!this.kinds.length) {
      this.drawnKinds = [{ mesh: this.mesh, material: this.material, height: this.height, width: this.width, tipShade: this.tipShade, tipColor: [0, 0, 0, 0], weight: 1 }];
      return;
    }
    this.drawnKinds = this.kinds.map((k) => {
      const m = new LitMaterial();
      m.color = new Color(k.color[0], k.color[1], k.color[2], 1);
      m.specularStrength = 0.05;
      m.roughness = 0.9;
      return {
        mesh: grassTuft(k.tuft), material: m, height: k.height, width: k.width,
        tipShade: Math.max(0.001, k.tipShade), tipColor: [k.tipColor[0], k.tipColor[1], k.tipColor[2], k.tipAmount], weight: k.weight,
      };
    });
  }

  /**
   * Generates a single grass tile, potentially splitting it into multiple kinds if mixed grass is configured.
   * @param terrain The terrain behaviour providing grid access.
   * @param tx The tile X coordinate.
   * @param tz The tile Z coordinate.
   * @param key A unique key derived from terrain chunk data and grass parameters.
   * @param density The density factor for grass placement.
   * @returns {GrassTile} The generated tile structure containing parts.
   */
  private make(terrain: TerrainBehaviour, tx: number, tz: number, key: string, density = this.density): GrassTile {
    const enabled = this.entries.filter((e) => e.enabled);
    if (enabled.length) return this.makeFromEntries(terrain, tx, tz, key, density, enabled);
    const kinds = this.drawnKinds, single = kinds.length === 1;
    const { data, count } = grassTile(terrain.grid, tx, tz, this.tile, (x, z, out) => biomeCover(terrain, x, z, out, 'grass'), {
      seed: this.seed, density, layers: this.layers, water: this.water, fill: this.autoFill,
      height: single ? kinds[0].height : 1, width: single ? kinds[0].width : 1,
    });
    const groups = single ? [{ data, count }] : splitGrass(data, count, kinds, this.seed, this.patches);
    const parts: GrassTile['parts'] = [];
    groups.forEach((g, k) => {
      if (g.count) parts.push(this.kindPart(kinds[k], tx, tz, g.data, g.count));
    });
    return { key, parts };
  }

  /**
   * A tile from the library: each entry where its layers, heights and slope
   * suit, drawn from its prop (by variant, at the level of detail for the
   * distance) or, for `builtin:` entries, as a built-in tuft.
   */
  private makeFromEntries(terrain: TerrainBehaviour, tx: number, tz: number, key: string, density: number, enabled: TerrainPropEntry[]): GrassTile {
    const sets = enabled.map((e) => (e.asset.startsWith(BUILTIN_PROP) ? null : this.library.get(e.asset)));
    // Props as tall as the behaviour's tufts at size 1; built-in kinds are sized below.
    const scaled = enabled.map((e, k) => scaledEntry(e, propUnit(sets[k], this.height, 'height')));
    const groups = entryTile(terrain.grid, tx, tz, this.tile, (x, z, out) => biomeCover(terrain, x, z, out, 'grass'), scaled, this.layers, {
      seed: this.seed, density, water: this.water, shore: 0.1, fill: this.autoFill, channel: GRASS_CHANNEL, clusters: 0,
      smallMostly: false, tint: [0.35, 0.65], sinks: sets.map((set) => (set ? set.header.footprint.sink : 0.03)),
    });
    const parts: GrassTile['parts'] = [];
    groups.forEach((g, k) => {
      if (!g.count) return;
      const entry = enabled[k], set = sets[k];
      if (entry.asset.startsWith(BUILTIN_PROP)) {
        const name = entry.asset.slice(BUILTIN_PROP.length).toLowerCase();
        const kind = this.drawnKinds.find((d, i) => (this.kinds[i]?.name ?? 'grass').toLowerCase() === name) ?? this.drawnKinds[0];
        for (let i = 0; i < g.count; i++) {
          g.data[i * INSTANCE_FLOATS + 4] *= kind.width;
          g.data[i * INSTANCE_FLOATS + 5] *= kind.height;
        }
        parts.push(this.kindPart(kind, tx, tz, g.data, g.count));
        return;
      }
      if (!set?.lods.length) return;
      splitVariants(g, set.lods.length).forEach((v, variant) => {
        if (!v.count) return;
        const draw = makePropDraw(this.gl, this.parent!, set, variant, v.data, v.count, { name: `Grass ${tx},${tz}`, wind: this.wind, shadows: false, lod: 0 });
        this.parent!.scene!.addEntity(draw.entity);
        parts.push({ entity: draw.entity, renderer: draw.renderer, count: v.count, draw });
      });
    });
    return { key, parts };
  }

  /** A renderer of built-in tufts of one kind on a tile. */
  private kindPart(kind: DrawnKind, tx: number, tz: number, data: Float32Array, count: number): GrassTile['parts'][number] {
    const e = new SceneEntity(`Grass ${tx},${tz}`);
    e.transient = true;
    e.transform.setParent(this.transform);
    const r = new InstancedMeshRendererBehaviour(this.gl);
    r.mesh = new Mesh();
    kind.mesh.sharesBuffers = true;
    r.mesh.meshData = kind.mesh;
    const shader = new LitShader(this.gl, kind.material);
    // Every tile of a kind uses one program: compiled once, not per tile.
    shader.shareProgram = true;
    r.shader = shader;
    r.wind = this.wind;
    r.tipShade = kind.tipShade;
    r.tipColor = kind.tipColor;
    r.castShadows = false;
    r.enableCullFace = false;
    r.setInstances(data, count);
    e.addBehaviour(r);
    this.parent!.scene!.addEntity(e);
    return { entity: e, renderer: r, count };
  }

  /** Changes with the entries and as their props load: the tiles are made again then. */
  private get libraryKey(): string {
    return this.entries.some((e) => e.enabled) ? `${JSON.stringify(this.entries)}:${this.library.version}` : '';
  }

  private drop(t: GrassTile): void {
    for (const p of t.parts) {
      this.parent?.scene?.removeEntity(p.entity);
      p.entity.transform.setParent(null);
    }
  }
}