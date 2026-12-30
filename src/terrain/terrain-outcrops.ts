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
import { Camera } from '../entities/camera';
import { Color } from '../core/color';
import { EngineQuality } from '../core/render/engine-quality';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { INSTANCE_FLOATS } from '../core/render/instancing';
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { LitMaterial } from '../materials/lit-material';
import { LitShader } from '../shaders/lit-shader';
import { Mesh, MeshData } from '../core/mesh';
import { TerrainGrid } from './terrain-data';
import { SceneEntity } from '../entities/entity';
import { TerrainBehaviour } from './terrain-behaviour';
import { TerrainShader } from './terrain-shader';
import { BUILTIN_PROP, PropLibrary, TerrainPropEntry } from './terrain-prop-entries';
import { PackedPlant, PlantCell, PlantCells, PlantField, PlantGroup } from './plants';
import { PropDraws } from './prop-draws';
import { PropEntries } from './prop-entries';
import { Biomes } from './terrain-biomes';
import { RockColliders, RockGroup } from './rock-colliders';
import { DEFAULT_OUTCROPS, OutcropArea, OutcropGround, OutcropRocks } from './outcrop-rocks';

/**
 * @interface OutcropTile
 * @description Represents a single tile's data for rock outcrops.
 */
interface OutcropTile { key: string; parts: Float32Array[]; rocks: number; props: Map<string, Float32Array> }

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
  /** Far away, draws props as crossed planes with photographs of them instead of their meshes. */
  impostors = true;
  /** Metres from the camera with outcrops (scaled by the quality's grass radius). */
  radius = 250;
  /** A tile's side (m). */
  tile = 128;
  /** Tiles made a frame. */
  perFrame = 2;
  /** Metres from the camera where props collide, by the collision they were baked with; 0 for none. */
  colliderReach = 40;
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
  /** Draws the props' rocks; made with the first. */
  private field: PlantField | null = null;
  /** Collisions of the props' rocks near the camera; made with the first. */
  private rockColliders: RockColliders | null = null;
  private readonly propLooks = new Map<string, PlantGroup>();
  private looksMade = 0;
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
    this._serializationIgnoreKeys.push('madeNow', 'gl', 'tiles', 'meshes', 'renderers', 'looks', 'dirty', 'version', 'library', 'entries', 'field', 'rockColliders', 'propLooks', 'looksMade', 'propsKey');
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
      entries: PropEntries.write(this.entries),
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
    this.entries = PropEntries.read(entries);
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
    this.field?.destroy();
    this.rockColliders?.clear();
    this.dirty = true;
    this.version++;
  }

  /** Tiles made by the last refresh. */
  private madeNow = 0;

  /** Behind a loading screen: tiles until none is missing. */
  override prepareToShow(): boolean {
    this.refresh();
    return !this.madeNow;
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
    this.madeNow = 0;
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
    // Other entries: the props' looks are made again.
    if (this.libraryKey !== this.propsKey) {
      this.propsKey = this.libraryKey;
      this.propLooks.clear();
      this.looksMade++;
      this.dirty = true;
    }
    const field = (this.field ??= new PlantField(this.gl, this.parent!, 'rocks'));
    field.options.castShadows = this.castShadows;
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
        this.madeNow++;
        this.tiles.set(id, this.make(terrain, { x: tx * size, z: tz * size, size }, key));
        this.field?.set(id, this.propCells(this.tiles.get(id)!));
        if (old?.rocks || this.tiles.get(id)!.rocks || old?.props.size || this.tiles.get(id)!.props.size) this.dirty = true;
      }
    }
    for (const [id, t] of this.tiles) {
      if (want.has(id)) continue;
      if (t.rocks || t.props.size) this.dirty = true;
      this.tiles.delete(id);
      this.field?.set(id, []);
    }
    field.settle();
    const colliders = (this.rockColliders ??= new RockColliders(this.parent!));
    if (this.dirty) colliders.invalidate();
    colliders.sync(local[0], local[2], this.colliderReach, () => this.rockGroups());
    if (this.dirty) this.upload();
  }

  /**
   * @override destroy
   * @description Cleans up all associated renderers and tiles when the behaviour is destroyed.
   */
  override destroy(): void {
    this.dropRenderers();
    this.field?.destroy();
    this.field = null;
    this.rockColliders?.clear();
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
    const ground: OutcropGround = { grid: terrain.grid, cover: (x, z, out) => Biomes.cover(terrain, x, z, out, 'trees') };
    const enabled = this.entries.filter((e) => e.enabled);
    // With a library, its entries say which layers suit: the rocks are placed over any.
    const rocks = OutcropRocks.place(ground, area, VARIANTS, {
      seed: this.seed, density: this.density, cell: this.cell, size: this.size, slope: this.slope, heights: this.heights,
      layers: enabled.length ? [] : this.layers, clusters: this.clusters, sink: this.sink, water: this.water, fill: this.autoFill,
    });
    if (!enabled.length) return { key, parts: rocks.length ? OutcropRocks.instances(rocks, VARIANTS) : [], rocks: rocks.length, props: new Map() };
    const sets = enabled.map((e) => (e.asset.startsWith(BUILTIN_PROP) ? null : this.library.get(e.asset)));
    const { builtin, props } = OutcropRocks.entryInstances(rocks, enabled, sets, ground, this.layers, this.sink);
    let count = builtin.length;
    for (const p of props.values()) count += p.length / INSTANCE_FLOATS;
    return { key, parts: builtin.length ? OutcropRocks.instances(builtin, VARIANTS) : [], rocks: count, props };
  }

  /** Changes with the entries and as their props load: the tiles are made again then. */
  private get libraryKey(): string {
    return this.entries.some((e) => e.enabled) ? `${JSON.stringify(this.entries)}:${this.library.version}` : '';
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
  }

  /** The props' rocks of every tile. */
  private *rockGroups(): Generator<RockGroup> {
    const enabled = this.entries.filter((e) => e.enabled);
    for (const { props } of this.tiles.values()) {
      for (const [key, data] of props) {
        const [k, variant] = key.split(':').map(Number), set = enabled[k] ? this.library.get(enabled[k].asset) : null;
        if (set?.lods.length) yield { set, variant, data };
      }
    }
  }

  /** A tile's prop rocks, cut into cells with their looks. */
  private propCells(tile: OutcropTile): PlantCell[] {
    const enabled = this.entries.filter((e) => e.enabled), rocks: PackedPlant[] = [];
    for (const [key, data] of tile.props) {
      const [k, variant] = key.split(':').map(Number);
      const set = enabled[k] ? this.library.get(enabled[k].asset) : null;
      if (!set?.lods.length) continue;
      let group = this.propLooks.get(key);
      if (!group) this.propLooks.set(key, (group = PropDraws.group(this.gl, `rocks:${this.looksMade}:${key}`, set, variant, { wind: null, impostors: this.impostors, roundLight: false })));
      for (let i = 0; i < data.length; i += INSTANCE_FLOATS) rocks.push({ group, data: data.subarray(i, i + INSTANCE_FLOATS) });
    }
    return PlantCells.cut(rocks);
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
    if (!this.meshes.length) this.meshes = OutcropRocks.meshes(VARIANTS);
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
      r.statsGroup = 'rocks';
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