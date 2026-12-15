// Plants on a terrain: species scattered per chunk (terrain-scatter.ts) where
// their layers cover the ground, drawn as instances (one instanced renderer per
// part and look on each chunk, transient child entities), built again when a
// chunk's heights, painting or the numbers change.
import { vec2, vec3 } from 'gl-matrix';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { INSTANCE_FLOATS, packInstance } from '../core/render/instancing';
import { EngineQuality, TerrainQuality } from '../core/render/engine-quality';
import { Color } from '../core/color';
import { Mesh, MeshData } from '../core/mesh';
import { SceneEntity } from '../entities/entity';
import { LitMaterial } from '../materials/lit-material';
import { LathePrimitive } from '../primitives/lathe-primitive';
import { SpherePrimitive } from '../primitives/sphere-primitive';
import { LitShader } from '../shaders/lit-shader';
import { TerrainBehaviour } from './terrain-behaviour';
import { biomeCover } from './terrain-biomes';
import { TerrainGrid } from './terrain-data';
import { DEFAULT_SCATTER, scatter, ScatterItem, ScatterOptions, ScatterSpecies } from './terrain-scatter';
import { Camera } from '../entities/camera';
import { PropSet } from '../props/prop-set';
import {
  BUILTIN_PROP, ENTRY_VARIANTS, makePropDraw, PropDraw, PropLibrary, readPropEntries, setPropLod, TerrainPropEntry, writePropEntries, propUnit, scaledEntry, PROP_METRES,
} from './terrain-prop-entries';

/** One mesh of a plant (a trunk, a crown) and its material for each look. */
export interface VegetationPart {
  /** In plant units: 1 is the plant's height up y and its radius across x and z. */
  mesh: MeshData;
  /** Picked by the plant's variant (wrapping round). */
  materials: LitMaterial[];
}

/**
 * @interface VegetationSpecies
 * @extends ScatterSpecies
 * @description Defines a specific type of plant species, including its physical properties and parts.
 */
export interface VegetationSpecies extends ScatterSpecies {
  name: string;
  /** Metres at scale 1. */
  height: number;
  radius: number;
  /** The trunk's radius (m) at scale 1, for `pushOut`: 0 for plants you walk through. */
  trunk: number;
  parts: VegetationPart[];
  /** Drawn from a baked prop (an entry of the library) instead of `parts`; its sizes are in prop units, `scale` makes them metres. */
  prop?: string;
}

/** The layers trees grow on when an entry names none (the built-in trees' own). */
export const TREE_LAYERS = [0];

/** The built-in trees as library entries name them: `builtin:pine`, `builtin:broadleaf`. */
export const BUILTIN_TREES: Record<string, number> = { pine: 0, broadleaf: 1 };

/**
 * @interface MeshPlacement
 * @description Defines the transformation (position, scale, rotation) for a single instance of a mesh.
 */
export interface MeshPlacement {
  /** World position [x, y, z]. */
  at: [number, number, number];
  /** Scale [x, y, z]. */
  scale: [number, number, number];
  /** Rotation around the Y-axis (in radians). */
  turn: number;
}

/**
 * Copies of a mesh, each placed, merged into one mesh; normals follow the scale.
 * @param part The base mesh data.
 * @param places An array of placements for this mesh part.
 * @returns A new MeshData containing all merged and transformed geometry.
 */
export function mergePlaced(part: MeshData, places: MeshPlacement[]): MeshData {
  const v: vec3[] = [], n: vec3[] = [], uv: vec2[] = [], idx: number[] = [];
  for (const { at, scale, turn } of places) {
    const base = v.length, cs = Math.cos(turn), sn = Math.sin(turn);
    part.vertices.forEach((p, i) => {
      const x = p[0] * scale[0], z = p[2] * scale[2];
      v.push([x * cs - z * sn + at[0], p[1] * scale[1] + at[1], x * sn + z * cs + at[2]]);
      const q = part.normals[i] ?? [0, 1, 0];
      const nx = q[0] / scale[0], ny = q[1] / scale[1], nz = q[2] / scale[2], l = Math.hypot(nx, ny, nz) || 1;
      n.push([(nx * cs - nz * sn) / l, ny / l, (nx * sn + nz * cs) / l]);
      uv.push(part.uvs[i] ?? [0, 0]);
    });
    for (const i of part.indices) idx.push(base + i);
  }
  const m = new MeshData(v, n, uv, idx);
  m.providedNormals = true;
  return m;
}

/**
 * Low trees in plant units (height 1, crown radius 1), a trunk and a crown
 * each: a pine (a tiered cone) or a broadleaf (a round crown).
 * @param kind The type of tree ('pine' or 'broadleaf').
 * @returns An object containing the merged MeshData for the trunk and crown.
 */
export function treeParts(kind: 'pine' | 'broadleaf'): { trunk: MeshData; crown: MeshData } {
  const trunk = new LathePrimitive([[0.6, 1], [1, 0]], 6);
  if (kind === 'pine') {
    const cone = new LathePrimitive([[0, 1], [0.42, 0.68], [0.26, 0.68], [0.72, 0.38], [0.46, 0.38], [1, 0.04], [0, 0]], 8);
    return {
      trunk: mergePlaced(trunk, [{ at: [0, -0.05, 0], scale: [0.13, 0.35, 0.13], turn: 0 }]),
      crown: mergePlaced(cone, [{ at: [0, 0.16, 0], scale: [1, 0.84, 1], turn: 0 }]),
    };
  }
  return {
    trunk: mergePlaced(trunk, [{ at: [0, -0.05, 0], scale: [0.11, 0.47, 0.11], turn: 0 }]),
    crown: mergePlaced(new SpherePrimitive(1, 8, 6), [{ at: [0, 0.64, 0], scale: [1, 0.36, 1], turn: 0 }]),
  };
}

/**
 * Creates a simple, uniform LitMaterial.
 * @param r Red component.
 * @param g Green component.
 * @param b Blue component.
 * @returns A configured LitMaterial instance.
 */
function plainMaterial(r: number, g: number, b: number): LitMaterial {
  const m = new LitMaterial();
  m.color = new Color(r, g, b, 1);
  m.specularStrength = 0.04;
  m.roughness = 0.95;
  return m;
}

/**
 * Pines and broadleaves on layer `grass` (0, the first, by default):
 * broadleaves (in two greens) low down, pines higher up, meeting around 14 m.
 * @param grass The layer index to apply these species to.
 * @returns An array of configured VegetationSpecies.
 */
export function defaultTrees(grass = 0): VegetationSpecies[] {
  const bark = plainMaterial(0.36, 0.25, 0.16);
  const pine = treeParts('pine'), broad = treeParts('broadleaf');
  return [
    {
      name: 'Pine', layers: [grass], heights: [14, 100000], fade: 10, height: 10, radius: 2.3, trunk: 0.3,
      parts: [{ mesh: pine.trunk, materials: [bark] }, { mesh: pine.crown, materials: [plainMaterial(0.11, 0.27, 0.15)] }],
    },
    {
      name: 'Broadleaf', layers: [grass], heights: [-100000, 14], fade: 10, variants: 2, height: 7.5, radius: 3, trunk: 0.33,
      parts: [{ mesh: broad.trunk, materials: [bark] }, { mesh: broad.crown, materials: [plainMaterial(0.24, 0.44, 0.15), plainMaterial(0.33, 0.5, 0.17)] }],
    },
  ];
}

/**
 * @interface ChunkPlants
 * @description Holds the scattered plant items and the resulting scene entities for a single terrain chunk.
 */
interface ChunkPlants { key: string; items: ScatterItem[]; entities: SceneEntity[]; props: PropDraw[]; cx: number; cz: number }

/**
 * Put it on the entity with the TerrainBehaviour. It scatters `species` on
 * every chunk and keeps them up to date: a chunk is built again (at most
 * `perFrame` a frame) once its heights, painting or the numbers change, and not during a
 * stroke unless `holdDuringStrokes` is false.
 * @extends EntityBehaviour
 */
export class TerrainVegetationBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainVegetationBehaviour';

  /**
   * Creates an instance of TerrainVegetationBehaviour.
   * @param gl The WebGL2RenderingContext.
   * @returns A new TerrainVegetationBehaviour instance.
   */
  static override instanciate(gl: WebGL2RenderingContext): TerrainVegetationBehaviour {
    return new TerrainVegetationBehaviour(gl);
  }

  species: VegetationSpecies[];
  /**
   * The library: baked props (and `builtin:pine` / `builtin:broadleaf`), each
   * with its own layers, heights, slope, weight and size. When any is enabled
   * it replaces `species`; empty keeps the built-in trees (older scenes).
   */
  entries: TerrainPropEntry[] = [];
  seed = DEFAULT_SCATTER.seed;
  /** 0 none to 1 the most. */
  density = DEFAULT_SCATTER.density;
  /** Metres between candidates. */
  cell = DEFAULT_SCATTER.cell;
  /** The water's level (terrain space) or null: nothing grows under it. */
  water: number | null = null;
  woods = DEFAULT_SCATTER.woods;
  open = DEFAULT_SCATTER.open;
  /** Grow wherever the layers suit by themselves (true), or only where trees are painted in (false). */
  autoFill = true;
  /** Chunks built a frame (each takes some milliseconds). */
  perFrame = 1;
  /** Waits for a stroke to end before building the chunks it changed. */
  holdDuringStrokes = true;
  castShadows = true;
  /** Wind for props baked with wind (direction x, z, strength in m, speed), or null for still trees. */
  wind: [number, number, number, number] | null = [0.8, 0.6, 0.25, 0.9];

  private readonly chunks = new Map<string, ChunkPlants>();
  private speciesVersion = 0;
  private drawnShadows = true;
  private readonly cover = new Float32Array(8);
  private library: PropLibrary;
  /** The species scattered now: `species`, or the enabled entries'. */
  private scattered: VegetationSpecies[] = [];

  /**
   * Constructs the vegetation behaviour.
   * @param gl The WebGL2RenderingContext.
   * @param species Optional array of species to use; defaults to defaultTrees().
   */
  constructor(public gl: WebGL2RenderingContext, species?: VegetationSpecies[]) {
    super();
    this.species = species ?? defaultTrees();
    this.library = new PropLibrary(gl);
    this._serializationIgnoreKeys.push('gl', 'species', 'chunks', 'speciesVersion', 'cover', 'library', 'scattered', 'entries', 'wind');
  }

  /**
   * Serializes the entity state to JSON, including automatically managed properties.
   * @returns A JsonSerializedData object containing the entity's state.
   */
  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), entries: writePropEntries(this.entries), wind: this.wind ? [...this.wind] : null };
  }

  /**
   * Deserializes the entity state from JSON, including automatically managed properties.
   * @param jsonObject The JsonSerializedData object to load from.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { entries, wind, ...rest } = jsonObject as { entries?: unknown; wind?: unknown } & JsonSerializedData;
    this.deserializeAutomatically(rest);
    this.entries = readPropEntries(entries);
    if (wind === null) this.wind = null;
    else if (Array.isArray(wind) && wind.length === 4 && wind.every((v) => typeof v === 'number')) this.wind = [wind[0], wind[1], wind[2], wind[3]];
  }

  /**
   * Gets the terrain behaviour this entity is attached to.
   * @returns The TerrainBehaviour instance, or undefined if not found.
   */
  get terrain(): TerrainBehaviour | undefined {
    return this.parent?.getBehaviour(TerrainBehaviour) ?? undefined;
  }

  /**
   * Gets the total count of plants currently rendered across all chunks.
   * @returns The total number of plant instances.
   */
  get count(): number {
    let n = 0;
    for (const c of this.chunks.values()) n += c.items.length;
    return n;
  }

  /**
   * Retrieves the scatter items for a specific chunk coordinate.
   * @param cx Chunk X coordinate.
   * @param cz Chunk Z coordinate.
   * @returns An array of ScatterItem objects for the given chunk.
   */
  itemsOf(cx: number, cz: number): readonly ScatterItem[] {
    return this.chunks.get(TerrainGrid.key(cx, cz))?.items ?? [];
  }

  /**
   * Increments the species version, forcing a rebuild of all chunks on the next update cycle.
   */
  rebuild(): void {
    this.speciesVersion++;
  }

  /**
   * Updates the entity state, triggering a refresh of vegetation if necessary.
   * @param elapsed The time elapsed since the last update.
   */
  override update(elapsed: number): void {
    super.update(elapsed);
    this.refresh();
  }

  /**
   * Builds the chunks that have changed, respecting the perFrame limit.
   * This method should be called when the entity is not actively updating (e.g., after a major state change).
   * @param limit The maximum number of chunks to build in this call (defaults to perFrame).
   */
  refresh(limit = this.perFrame): void {
    const terrain = this.terrain, scene = this.parent?.scene;
    if (!terrain || !scene) return;
    if (this.holdDuringStrokes && terrain.history.isOpen) return;
    this.refreshShadows();
    // The host's tree density changes the key: the chunks are scattered again, `limit` a frame.
    const density = Math.min(EngineQuality.scale(this.density, 'treeDensity'), 1);
    const options: Partial<ScatterOptions> = { seed: this.seed, density, cell: this.cell, water: this.water, woods: this.woods, open: this.open, fill: this.autoFill };
    const species = this.resolveSpecies();
    const numbers = `${this.seed}:${density}:${this.cell}:${this.water}:${this.woods}:${this.open}:${this.autoFill}:${this.speciesVersion}:${this.libraryKey}`;
    const present = new Set<string>();
    let built = 0;
    for (const c of terrain.grid.all()) {
      const id = TerrainGrid.key(c.cx, c.cz);
      present.add(id);
      const key = `${c.heightVersion}:${c.splatVersion}:${c.plantsVersion}:${c.biomeVersion}:${numbers}`;
      const old = this.chunks.get(id);
      if (old?.key === key || built >= limit) continue;
      built++;
      old?.entities.forEach((e) => this.drop(e));
      const items = scatter(terrain.grid, c, species, (x, z, out) => biomeCover(terrain, x, z, out, 'trees'), options);
      const props: PropDraw[] = [];
      this.chunks.set(id, { key, items, entities: this.buildMeshes(items, id, props, this.chunkDistance(terrain, c.cx, c.cz)), props, cx: c.cx, cz: c.cz });
    }
    this.refreshLods(terrain);
    for (const [id, c] of this.chunks) {
      if (present.has(id)) continue;
      c.entities.forEach((e) => this.drop(e));
      this.chunks.delete(id);
    }
  }

  /**
   * Pushes a world point out of any trunk it is within `radius` of (for
   * walking among trees). Returns whether it moved.
   * @param point The world point to check and potentially move.
   * @param radius The exclusion radius around trunks.
   * @returns True if the point was moved, false otherwise.
   */
  pushOut(point: vec3, radius: number): boolean {
    const terrain = this.terrain;
    if (!terrain) return false;
    const local = terrain.toLocal(point);
    const size = terrain.settings.size;
    let moved = false;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        for (const it of this.itemsOf(Math.floor(local[0] / size) + dx, Math.floor(local[2] / size) + dz)) {
          const trunk = this.scattered[it.species]?.trunk ?? 0;
          if (trunk <= 0) continue;
          const ox = local[0] - it.x, oz = local[2] - it.z, min = trunk * it.scale + radius;
          const d = Math.hypot(ox, oz);
          if (d >= min || d === 0) continue;
          local[0] += (ox / d) * (min - d);
          local[2] += (oz / d) * (min - d);
          moved = true;
        }
      }
    }
    if (moved) {
      const m = terrain.transform.modelMatrix;
      point[0] = m[0] * local[0] + m[4] * local[1] + m[8] * local[2] + m[12];
      point[2] = m[2] * local[0] + m[6] * local[1] + m[10] * local[2] + m[14];
    }
    return moved;
  }

  /**
   * Cleans up all associated scene entities and clears the chunk map upon destruction.
   */
  override destroy(): void {
    for (const c of this.chunks.values()) c.entities.forEach((e) => this.drop(e));
    this.chunks.clear();
    super.destroy();
  }

  /**
   * Builds the visual representations (instanced meshes) for all scattered items in a chunk.
   * @param items The array of ScatterItem instances for the chunk.
   * @param id The unique identifier for the chunk.
   * @returns An array of SceneEntity objects representing the rendered plants.
   */
  private buildMeshes(items: ScatterItem[], id: string, props: PropDraw[], distance: number): SceneEntity[] {
    const scene = this.parent?.scene;
    if (!scene || !items.length) return [];
    const groups = new Map<string, { mesh: MeshData; material: LitMaterial; items: ScatterItem[] }>();
    const propGroups = new Map<string, { set: PropSet; variant: number; items: ScatterItem[] }>();
    for (const it of items) {
      const s = this.scattered[it.species];
      if (s.prop) {
        const set = this.library.get(s.prop);
        if (!set?.lods.length) continue;
        const variant = it.variant % set.lods.length, key = `${it.species}:${variant}`;
        let g = propGroups.get(key);
        if (!g) propGroups.set(key, (g = { set, variant, items: [] }));
        g.items.push(it);
        continue;
      }
      s.parts.forEach((p, k) => {
        const material = p.materials[it.variant % p.materials.length];
        const key = `${it.species}:${k}:${p.materials.indexOf(material)}`;
        let g = groups.get(key);
        if (!g) groups.set(key, (g = { mesh: p.mesh, material, items: [] }));
        g.items.push(it);
      });
    }
    const entities: SceneEntity[] = [];
    for (const g of groups.values()) {
      const data = new Float32Array(g.items.length * INSTANCE_FLOATS);
      g.items.forEach((it, i) => {
        const s = this.scattered[it.species];
        // A little lighter or darker each, from where it stands.
        const tint = 0.42 + 0.16 * ((Math.sin(it.x * 12.9898 + it.z * 78.233) * 43758.5453) % 1 + 1) % 1;
        packInstance(data, i, it.x, it.y, it.z, it.turn, s.radius * it.scale, s.height * it.scale, tint);
      });
      const e = new SceneEntity(`Plants ${id}`);
      e.transient = true;
      e.transform.setParent(this.transform);
      const r = new InstancedMeshRendererBehaviour(this.gl);
      r.mesh = new Mesh();
      // Every chunk draws the same part: one upload, shared.
      g.mesh.sharesBuffers = true;
      r.mesh.meshData = g.mesh;
      const shader = new LitShader(this.gl, g.material);
      // One program for every chunk's renderer of a part: compiled once.
      shader.shareProgram = true;
      r.shader = shader;
      r.castShadows = this.drawnShadows = this.shadowsNow;
      r.setInstances(data);
      e.addBehaviour(r);
      scene.addEntity(e);
      entities.push(e);
    }
    for (const g of propGroups.values()) {
      const data = new Float32Array(g.items.length * INSTANCE_FLOATS), sink = g.set.header.footprint.sink;
      g.items.forEach((it, i) => {
        const tint = 0.42 + 0.16 * ((Math.sin(it.x * 12.9898 + it.z * 78.233) * 43758.5453) % 1 + 1) % 1;
        packInstance(data, i, it.x, it.y - sink * it.scale, it.z, it.turn, it.scale, it.scale, tint, it.x * 0.37 + it.z * 0.21);
      });
      const draw = makePropDraw(this.gl, this.parent!, g.set, g.variant, data, g.items.length, {
        name: `Plants ${id}`, wind: this.wind, shadows: this.drawnShadows = this.shadowsNow, lod: 0,
      });
      setPropLod(this.gl, draw, distance);
      scene.addEntity(draw.entity);
      entities.push(draw.entity);
      props.push(draw);
    }
    return entities;
  }

  /**
   * The species to scatter: the enabled library entries (built-in trees or
   * props, each with its own layers, heights, slope, weight and size), or
   * `species` when none is enabled.
   * @returns The species, also kept for `pushOut`.
   */
  private resolveSpecies(): VegetationSpecies[] {
    const enabled = this.entries.filter((e) => e.enabled);
    if (!enabled.length) return (this.scattered = this.species);
    const builtins = defaultTrees();
    this.scattered = enabled.map((e) => {
      const rules = { weight: e.weight, heights: e.heights, fade: e.heights ? 6 : undefined, maxSlope: e.slope, scale: e.size };
      if (e.asset.startsWith(BUILTIN_PROP)) {
        const b = builtins[BUILTIN_TREES[e.asset.slice(BUILTIN_PROP.length)] ?? 1];
        return { ...b, ...rules, heights: e.heights ?? b.heights, fade: e.heights ? 6 : b.fade, layers: e.layers.length ? e.layers : b.layers };
      }
      const set = this.library.get(e.asset), f = set?.header.footprint;
      return {
        ...rules, scale: scaledEntry(e, propUnit(set, PROP_METRES.tree, 'height')).size, name: e.asset, prop: e.asset, layers: e.layers.length ? e.layers : TREE_LAYERS, variants: ENTRY_VARIANTS,
        height: f?.height ?? 1, radius: f?.radius ?? 1, trunk: f?.trunk ?? 0, parts: [],
      };
    });
    return this.scattered;
  }

  /** Changes with the entries and as their props load: the chunks are built again then. */
  private get libraryKey(): string {
    return this.entries.some((e) => e.enabled) ? `${JSON.stringify(this.entries)}:${this.library.version}` : '';
  }

  /**
   * Horizontal metres from the camera to a chunk (0 inside it).
   * @param terrain The terrain.
   * @param cx The chunk's column.
   * @param cz The chunk's row.
   */
  private chunkDistance(terrain: TerrainBehaviour, cx: number, cz: number): number {
    const eye = Camera.mainCamera?.transform.worldPosition;
    if (!eye) return 0;
    const local = terrain.toLocal(eye), size = terrain.settings.size;
    const dx = Math.max(cx * size - local[0], 0, local[0] - (cx + 1) * size);
    const dz = Math.max(cz * size - local[2], 0, local[2] - (cz + 1) * size);
    return Math.hypot(dx, dz);
  }

  /**
   * Moves every chunk's props to the level of detail for its distance.
   * @param terrain The terrain.
   */
  private refreshLods(terrain: TerrainBehaviour): void {
    for (const c of this.chunks.values()) {
      if (!c.props.length) continue;
      const d = this.chunkDistance(terrain, c.cx, c.cz);
      for (const p of c.props) setPropLod(this.gl, p, d);
    }
  }

  /**
   * Sets the trees' part of a quality preset (`Scene.applyQuality`): their shadows.
   * @param q The TerrainQuality preset object.
   */
  applyTerrainQuality(q: TerrainQuality): void {
    this.castShadows = q.treeShadows;
  }

  /**
   * Checks if shadows should be drawn based on the current configuration and engine quality settings.
   * @returns True if shadows are enabled.
   */
  private get shadowsNow(): boolean {
    return this.castShadows && EngineQuality.pick(true, 'treeShadows');
  }

  /**
   * Updates the shadow rendering state for all entities in all chunks if the global shadow setting changes.
   */
  private refreshShadows(): void {
    const want = this.shadowsNow;
    if (want === this.drawnShadows) return;
    this.drawnShadows = want;
    for (const c of this.chunks.values()) {
      for (const e of c.entities) {
        const r = e.getBehaviour(InstancedMeshRendererBehaviour);
        if (r) r.castShadows = want;
      }
      for (const p of c.props) p.renderer.castShadows = want && p.set.header.shadows;
    }
  }

  /**
   * Removes a scene entity from the scene and detaches it from its parent transform.
   * @param e The SceneEntity to drop.
   */
  private drop(e: SceneEntity): void {
    this.parent?.scene?.removeEntity(e);
    e.transform.setParent(null);
  }
}