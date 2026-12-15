// Small stones on the ground, near the camera: tiles around it like the
// grass's, each a few instanced rock meshes, thinning out with distance. They
// lie on the layers they suit (and as the biomes let plants grow), on ground
// not too steep and above the water, and where they are painted (the
// terrain's 'stones' plant channel); `autoFill` off leaves only the painted. No shadows and no collision: they are
// there to be looked at.
import { vec3 } from 'gl-matrix';
import { biomeCover } from './terrain-biomes';
import { Camera } from '../entities/camera';
import { paintedFit, plantChannelIndex, TerrainGrid } from './terrain-data';
import { Color } from '../core/color';
import { EngineQuality } from '../core/render/engine-quality';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { grassFalloff } from './terrain-grass';
import { INSTANCE_FLOATS, packInstance } from '../core/render/instancing';
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { LitMaterial } from '../materials/lit-material';
import { LitShader } from '../shaders/lit-shader';
import { Mesh, MeshData } from '../core/mesh';
import { Noise2D, seededRandom } from './terrain-noise';
import { SceneEntity } from '../entities/entity';
import { TerrainBehaviour } from './terrain-behaviour';
import { rockVariants } from './terrain-rock-mesh';
import {
  BUILTIN_PROP, makePropDraw, PropDraw, PropLibrary, readPropEntries, setPropLod, TerrainPropEntry, writePropEntries, propUnit, scaledEntry, PROP_METRES,
} from './terrain-prop-entries';
import { entryTile, splitVariants } from './terrain-prop-tiles';
import { ColliderBehaviour } from '../physics/collider-behaviour';
import { PhysicsWorld } from '../physics/physics-world';
import { PropSet } from '../props/prop-set';

/** A stone that collides: a sphere in the terrain's space. */
export interface StoneSphere { x: number; y: number; z: number; r: number }

/**
 * The stones of a tile that collide: instances of a prop whose collision is a
 * sphere, at least `collision.minSize` across, as spheres sitting where the
 * stone is (radius from the header, times the instance's scale).
 * @param set The prop.
 * @param data Its packed instances.
 * @param count How many.
 * @returns The spheres (none when the prop does not collide as a sphere).
 */
export function stoneSpheres(set: PropSet, data: Float32Array, count: number): StoneSphere[] {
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
export const STONES_CHANNEL = plantChannelIndex('stones');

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

/**
 * @function smoothstep
 * @description Calculates a smooth interpolation factor between 0 and 1.
 * @param {number} a - The start value.
 * @param {number} b - The end value.
 * @param {number} x - The input value.
 * @returns {number} The smoothed value.
 */
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * @function pebbleTile
 * @description Generates the instanced data for pebbles within a specific tile area.
 * @param {PebbleGround} ground - The ground data context for the tile.
 * @param {number} tx - The tile X index.
 * @param {number} tz - The tile Z index.
 * @param {number} size - The side length of the tile in meters.
 * @param {Partial<PebbleOptions>} [options={}] - Optional overrides for default pebble options.
 * @returns {Array<{data: Float32Array; count: number}>} An array where each element contains the instance data and count for one rock variant.
 */
export function pebbleTile(ground: PebbleGround, tx: number, tz: number, size: number, options: Partial<PebbleOptions> = {}): { data: Float32Array; count: number }[] {
  const o = { ...DEFAULT_PEBBLES, ...options };
  const variants = Math.max(1, Math.round(o.variants));
  const random = seededRandom((o.seed * 2246822519) ^ (tx * 3266489917) ^ (tz * 668265263));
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
      const flat = 1 - smoothstep(o.maxSlope - 8, o.maxSlope, slope);
      fit = Math.min(fit, 1) * flat;
      // Painted in (towards 1, whatever the layers) or out (towards -1) by hand; the slope and the patches still thin them.
      fit = paintedFit(fit, painted) * (painted > 0 ? flat : 1);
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
      packInstance(v.data, v.count++, x, h - tall * 0.3, z, r6 * Math.PI * 2, across, tall, 0.5 + (r7 - 0.5) * o.variation, 0);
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
 * @function stonyLayers
 * @description Determines which terrain layers are suitable for stones based on their ground type.
 * @param {TerrainBehaviour} terrain - The terrain behaviour instance.
 * @returns {number[]} An array of layer indices suitable for stones.
 */
export function stonyLayers(terrain: TerrainBehaviour): number[] {
  return terrain.material.layers.map((l, i) => (['dirt', 'gravel', 'rock'].includes(l.ground) ? i : -1)).filter((i) => i >= 0);
}

/**
 * @interface PebbleTile
 * @description Represents a single tile's generated pebble data, linking it to its rendering components.
 */
interface PebbleTile {
  key: string;
  parts: { entity: SceneEntity; renderer: InstancedMeshRendererBehaviour; count: number; draw?: PropDraw }[];
  /** Stones that collide, and the entity holding their colliders while the tile is near. */
  spheres: StoneSphere[];
  colliders: SceneEntity | null;
}

/**
 * @class TerrainPebblesBehaviour
 * @description Manages the generation, rendering, and updating of small stone pebbles across the terrain surface near the camera.
 * @extends {EntityBehaviour}
 */
export class TerrainPebblesBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainPebblesBehaviour';

  /**
   * @static
   * @method instanciate
   * @description Factory method to create a new instance of TerrainPebblesBehaviour.
   * @param {WebGL2RenderingContext} gl - The WebGL 2 rendering context.
   * @returns {TerrainPebblesBehaviour} A new instance of the behaviour.
   */
  static override instanciate(gl: WebGL2RenderingContext): TerrainPebblesBehaviour {
    return new TerrainPebblesBehaviour(gl);
  }

  seed = DEFAULT_PEBBLES.seed;
  density = DEFAULT_PEBBLES.density;
  layers: number[] = [];
  size: [number, number] = [...DEFAULT_PEBBLES.size];
  maxSlope = DEFAULT_PEBBLES.maxSlope;
  clusters = DEFAULT_PEBBLES.clusters;
  water: number | null = null;
  variation = DEFAULT_PEBBLES.variation;
  /** @property {boolean} autoFill - Whether to fill based on layer data or only painted data. */
  autoFill = DEFAULT_PEBBLES.fill;
  /** @property {[number, number, number]} color - The base color of the stones (RGB). */
  color: [number, number, number] = [0.36, 0.34, 0.31];
  /** @property {number} radius - The maximum distance from the camera to render pebbles. */
  radius = 35;
  /** @property {number} tile - The side length of a single tile in meters. */
  tile = 16;
  /** @property {number} perFrame - How many tiles are processed per frame update. */
  perFrame = 1;
  /** @property {boolean} holdDuringStrokes - Whether to hold tile updates during terrain modification strokes. */
  holdDuringStrokes = true;
  /**
   * The library: baked props (and `builtin:pebble` for the built-in stones),
   * each with its own layers, heights, slope, weight and size. When any is
   * enabled it replaces the built-in stones; empty keeps them (older scenes).
   */
  entries: TerrainPropEntry[] = [];
  /**
   * Stones from props whose collision is a sphere (at least their `minSize`
   * across) get static sphere colliders in PhysicsWorld.main, on the tiles
   * near enough to be drawn whole.
   */
  colliders = true;

  private readonly tiles = new Map<string, PebbleTile>();
  private library: PropLibrary;
  private meshes: MeshData[] = [];
  private material: LitMaterial | null = null;
  private looks = '';
  private version = 0;

  /**
   * @constructor
   * @param {WebGL2RenderingContext} gl - The WebGL 2 rendering context.
   */
  constructor(public gl: WebGL2RenderingContext) {
    super();
    this.library = new PropLibrary(gl);
    this._serializationIgnoreKeys.push('gl', 'tiles', 'meshes', 'material', 'looks', 'version', 'library', 'entries');
  }

  /**
   * @getter terrain
   * @description Retrieves the associated TerrainBehaviour instance.
   * @returns {TerrainBehaviour | undefined} The terrain behaviour, or undefined if not found.
   */
  get terrain(): TerrainBehaviour | undefined {
    return this.parent?.getBehaviour(TerrainBehaviour) ?? undefined;
  }

  /**
   * @method toJsonObject
   * @description Serializes the behaviour state into a JSON structure for saving.
   * @returns {JsonSerializedData} The serialized data object.
   */
  override toJsonObject(): JsonSerializedData {
    return {
      ...super.toJsonObject(), ...this.serializeAutomatically(), layers: [...this.layers], size: [...this.size], color: [...this.color],
      entries: writePropEntries(this.entries),
    };
  }

  /**
   * @method fromJson
   * @description Deserializes the behaviour state from a JSON structure.
   * @param {JsonSerializedData} jsonObject - The data object to load from.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { layers, size, color, entries, ...rest } = jsonObject as { layers?: number[]; size?: number[]; color?: number[]; entries?: unknown } & JsonSerializedData;
    this.deserializeAutomatically(rest);
    this.entries = readPropEntries(entries);
    if (Array.isArray(layers)) this.layers = layers.filter((v) => typeof v === 'number');
    if (Array.isArray(size) && size.length === 2) this.size = [size[0], size[1]];
    if (Array.isArray(color) && color.length === 3) this.color = [color[0], color[1], color[2]];
  }

  /**
   * @getter drawn
   * @description Calculates the total number of pebble instances currently being drawn across all tiles.
   * @returns {number} The total count of drawn instances.
   */
  get drawn(): number {
    let n = 0;
    for (const t of this.tiles.values()) for (const p of t.parts) n += p.renderer.instancesDrawn;
    return n;
  }

  /**
   * @method rebuild
   * @description Forces a complete recalculation and regeneration of all pebble tiles.
   */
  rebuild(): void {
    for (const t of this.tiles.values()) this.drop(t);
    this.tiles.clear();
    this.version++;
  }

  /**
   * @method update
   * @description Updates the behaviour, triggering a refresh of the pebble tiles based on camera position.
   * @param {number} elapsed - The time elapsed since the last update.
   */
  override update(elapsed: number): void {
    super.update(elapsed);
    this.refresh();
  }

  /**
   * @method refresh
   * @description Determines which tiles should be visible, generates new ones if necessary, and drops old ones outside the view radius.
   */
  refresh(): void {
    const terrain = this.terrain, scene = this.parent?.scene;
    if (!terrain || !scene) return;
    const eye = Camera.mainCamera?.transform.worldPosition;
    if (!eye) return;
    this.resolveLooks();
    const local = terrain.toLocal(eye);
    const ground = terrain.grid.heightAt(local[0], local[2]) ?? local[1];
    const above = Math.max(0, local[1] - ground);
    // The grass's quality multipliers (no key of their own yet).
    const radius = EngineQuality.scale(this.radius, 'grassRadius');
    const density = EngineQuality.scale(this.density, 'grassDensity');
    const reach = Math.sqrt(Math.max(0, radius * radius - above * above));
    const size = this.tile, hold = this.holdDuringStrokes && terrain.history.isOpen;
    const numbers = `${this.seed}:${density}:${this.layers.join(',')}:${this.size.join(',')}:${this.maxSlope}:${this.clusters}:${this.water}:${this.variation}:${this.autoFill}:${this.version}:${this.looks}:${this.libraryKey}`;
    const want = new Set<string>();
    let made = 0;
    if (density > 0 && reach > 0) {
      const t0x = Math.floor((local[0] - reach) / size), t1x = Math.floor((local[0] + reach) / size);
      const t0z = Math.floor((local[2] - reach) / size), t1z = Math.floor((local[2] + reach) / size);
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
          const f = grassFalloff(Math.hypot(d, above), radius, 0.1);
          for (const p of tile.parts) {
            p.renderer.drawCount = Math.round(p.count * f);
            if (p.draw) setPropLod(this.gl, p.draw, Math.hypot(d, above));
          }
          // Only where every stone is drawn: no knocking into ones not shown.
          this.syncColliders(tile, id, f >= 0.999);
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
   * @method destroy
   * @description Cleans up all associated entities and tiles when the behaviour is destroyed.
   */
  override destroy(): void {
    for (const t of this.tiles.values()) this.drop(t);
    this.tiles.clear();
    super.destroy();
  }

  /**
   * @method resolveLooks
   * @description Rebuilds or updates the material and mesh data if the color or configuration has changed.
   */
  private resolveLooks(): void {
    const key = this.color.join(',');
    if (key === this.looks && this.material) return;
    this.looks = key;
    if (!this.meshes.length) this.meshes = rockVariants(DEFAULT_PEBBLES.variants, { seed: 11, detail: 1, lumps: 0.22, chips: 0.08, flatBottom: 0.4 });
    const m = new LitMaterial();
    m.color = new Color(this.color[0], this.color[1], this.color[2], 1);
    m.specularStrength = 0.08;
    m.roughness = 0.85;
    this.material = m;
  }

  /**
   * @method make
   * @description Generates the PebbleTile structure for a specific tile location.
   * @param {TerrainBehaviour} terrain - The terrain behaviour providing grid access.
   * @param {number} tx - The tile X index.
   * @param {number} tz - The tile Z index.
   * @param {string} key - A unique key identifying the tile's state.
   * @param {number} density - The density factor to use for generation.
   * @returns {PebbleTile} The newly created tile structure.
   */
  private make(terrain: TerrainBehaviour, tx: number, tz: number, key: string, density: number): PebbleTile {
    const enabled = this.entries.filter((e) => e.enabled);
    if (enabled.length) return this.makeFromEntries(terrain, tx, tz, key, density, enabled);
    const groups = pebbleTile({ grid: terrain.grid, cover: (x, z, out) => biomeCover(terrain, x, z, out, 'grass') }, tx, tz, this.tile, {
      seed: this.seed, density, layers: this.layers, size: this.size, maxSlope: this.maxSlope, clusters: this.clusters,
      water: this.water, variation: this.variation, variants: this.meshes.length, fill: this.autoFill,
    });
    const parts: PebbleTile['parts'] = [];
    groups.forEach((g, k) => {
      if (g.count) parts.push(this.stonePart(k, tx, tz, g.data, g.count));
    });
    return { key, parts, spheres: [], colliders: null };
  }

  /**
   * A tile from the library: each entry where its layers, heights and slope
   * suit (and the steepest ground the behaviour allows), drawn from its prop
   * by variant at the level of detail for the distance, or as built-in stones.
   */
  private makeFromEntries(terrain: TerrainBehaviour, tx: number, tz: number, key: string, density: number, enabled: TerrainPropEntry[]): PebbleTile {
    const sets = enabled.map((e) => (e.asset.startsWith(BUILTIN_PROP) ? null : this.library.get(e.asset)));
    // Built-in stones and props are PROP_METRES.stone across at size 1.
    const rules = enabled.map((e, k) => {
      const scaled = scaledEntry(e, sets[k] ? propUnit(sets[k], PROP_METRES.stone, 'width') : PROP_METRES.stone);
      return scaled.slope === undefined ? { ...scaled, slope: this.maxSlope } : scaled;
    });
    const groups = entryTile(terrain.grid, tx, tz, this.tile, (x, z, out) => biomeCover(terrain, x, z, out, 'grass'), rules, this.layers, {
      seed: this.seed, density, water: this.water, shore: 0.05, fill: this.autoFill,
      channel: STONES_CHANNEL, clusters: this.clusters, smallMostly: true,
      tint: [0.5 - this.variation / 2, 0.5 + this.variation / 2], sinks: sets.map((set) => set?.header.footprint.sink ?? 0),
    });
    const parts: PebbleTile['parts'] = [];
    const spheres: StoneSphere[] = [];
    groups.forEach((g, k) => {
      if (!g.count) return;
      const set = sets[k];
      if (set) spheres.push(...stoneSpheres(set, g.data, g.count));
      if (enabled[k].asset.startsWith(BUILTIN_PROP)) {
        // The built-in stones: flatter than wide, sunk by a third of their height.
        for (let i = 0; i < g.count; i++) {
          const q = i * INSTANCE_FLOATS, tall = g.data[q + 5] * 0.6;
          g.data[q + 5] = tall;
          g.data[q + 1] -= tall * 0.3;
        }
        splitVariants(g, this.meshes.length).forEach((v, variant) => {
          if (v.count) parts.push(this.stonePart(variant, tx, tz, v.data, v.count));
        });
        return;
      }
      if (!set?.lods.length) return;
      splitVariants(g, set.lods.length).forEach((v, variant) => {
        if (!v.count) return;
        const draw = makePropDraw(this.gl, this.parent!, set, variant, v.data, v.count, { name: `Pebbles ${tx},${tz}`, wind: null, shadows: false, lod: 0 });
        this.parent!.scene!.addEntity(draw.entity);
        parts.push({ entity: draw.entity, renderer: draw.renderer, count: v.count, draw });
      });
    });
    return { key, parts, spheres, colliders: null };
  }

  /**
   * Gives a tile's colliding stones their colliders, or takes them away.
   * @param tile The tile.
   * @param id Its name.
   * @param want Whether it should collide now.
   */
  private syncColliders(tile: PebbleTile, id: string, want: boolean): void {
    want = want && this.colliders && !!PhysicsWorld.main && tile.spheres.length > 0;
    if (want === !!tile.colliders) return;
    if (!want) {
      this.dropColliders(tile);
      return;
    }
    const e = new SceneEntity(`Stone colliders ${id}`);
    e.transient = true;
    e.transform.setParent(this.transform);
    for (const s of tile.spheres) {
      const col = new ColliderBehaviour({ type: 'sphere', radius: s.r });
      col.offset = [s.x, s.y, s.z];
      e.addBehaviour(col);
    }
    this.parent!.scene!.addEntity(e);
    tile.colliders = e;
  }

  private dropColliders(tile: PebbleTile): void {
    if (!tile.colliders) return;
    this.parent?.scene?.removeEntity(tile.colliders);
    tile.colliders.transform.setParent(null);
    tile.colliders = null;
  }

  /** A renderer of one built-in stone mesh on a tile. */
  private stonePart(variant: number, tx: number, tz: number, data: Float32Array, count: number): PebbleTile['parts'][number] {
    const e = new SceneEntity(`Pebbles ${tx},${tz}`);
    e.transient = true;
    e.transform.setParent(this.transform);
    const r = new InstancedMeshRendererBehaviour(this.gl);
    r.mesh = new Mesh();
    this.meshes[variant].sharesBuffers = true;
    r.mesh.meshData = this.meshes[variant];
    const shader = new LitShader(this.gl, this.material!);
    shader.shareProgram = true;
    r.shader = shader;
    r.castShadows = false;
    r.setInstances(data, count);
    e.addBehaviour(r);
    this.parent!.scene!.addEntity(e);
    return { entity: e, renderer: r, count };
  }

  /** Changes with the entries and as their props load: the tiles are made again then. */
  private get libraryKey(): string {
    return this.entries.some((e) => e.enabled) ? `${JSON.stringify(this.entries)}:${this.library.version}` : '';
  }

  private drop(t: PebbleTile): void {
    this.dropColliders(t);
    for (const p of t.parts) {
      this.parent?.scene?.removeEntity(p.entity);
      p.entity.transform.setParent(null);
    }
  }
}