// Grass on a terrain: tufts of low-poly blades drawn as instances, only near
// the camera. The ground is cut into square tiles; the tiles within `radius`
// get their tufts (where the grass layers cover the ground, as the rules and
// the painting lay them), drawn by one instanced renderer each, and fewer of
// them further out: a tile's tufts are in a random order, so drawing the first
// ones thins it evenly. Tiles are made as the camera comes near and dropped as
// it goes; a tile is made again when its chunk's heights or painting change.
import { vec3 } from 'gl-matrix';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { InstancedMeshRendererBehaviour } from '../behaviours/renderer/instanced-mesh-renderer-behaviour';
import { Color } from '../core/color';
import { Mesh, MeshData } from '../core/mesh';
import { INSTANCE_FLOATS } from '../core/render/instancing';
import { EngineQuality, TerrainQuality } from '../core/render/engine-quality';
import { Camera } from '../entities/camera';
import { SceneEntity } from '../entities/entity';
import { LitMaterial } from '../materials/lit-material';
import { LitShader } from '../shaders/lit-shader';
import { TerrainBehaviour } from './terrain-behaviour';
import { BUILTIN_PROP, PropDraw, PropLibrary, TerrainPropEntry } from './terrain-prop-entries';
import { PropTiles } from './terrain-prop-tiles';
import { GRASS_CHANNEL, DEFAULT_GRASS, GrassTuftOptions, GrassTiles } from './grass-tiles';
import { PropDraws } from './prop-draws';
import { PropEntries } from './prop-entries';
import { Biomes } from './terrain-biomes';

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

/** A kind ready to draw. */
interface DrawnKind { mesh: MeshData; material: LitMaterial; height: number; width: number; tipShade: number; tipColor: [number, number, number, number]; weight: number }

/** A structure holding the key and the parts (entities/renderers) of a grass tile. */
interface GrassTile { key: string; parts: { entity: SceneEntity; renderer: InstancedMeshRendererBehaviour; count: number; draw?: PropDraw }[] }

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
    this.mesh = GrassTiles.tuft();
    this.library = new PropLibrary(gl);
    this._serializationIgnoreKeys.push('madeNow', 'gl', 'tiles', 'version', 'material', 'mesh', 'center', 'drawnKinds', 'kindsKey', 'library', 'entries');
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
      entries: PropEntries.write(this.entries),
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
    this.entries = PropEntries.read(entries);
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

  /** Tiles made by the last refresh. */
  private madeNow = 0;

  /** Behind a loading screen: tiles until none is missing. */
  override prepareToShow(): boolean {
    this.refresh();
    return !this.madeNow;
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
    this.madeNow = 0;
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
        this.madeNow++;
          if (tile) this.drop(tile);
          tile = this.make(terrain, tx, tz, key, density);
          this.tiles.set(id, tile);
        }
        if (tile) {
          const f = GrassTiles.falloff(Math.hypot(d, above), radius);
          for (const p of tile.parts) {
            p.renderer.drawCount = Math.round(p.count * f);
            if (p.draw) PropDraws.setLod(this.gl, p.draw, Math.hypot(d, above));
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
        mesh: GrassTiles.tuft(k.tuft), material: m, height: k.height, width: k.width,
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
    const { data, count } = GrassTiles.create(terrain.grid, tx, tz, this.tile, (x, z, out) => Biomes.cover(terrain, x, z, out, 'grass'), {
      seed: this.seed, density, layers: this.layers, water: this.water, fill: this.autoFill,
      height: single ? kinds[0].height : 1, width: single ? kinds[0].width : 1,
    });
    const groups = single ? [{ data, count }] : GrassTiles.split(data, count, kinds, this.seed, this.patches);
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
    const scaled = enabled.map((e, k) => PropEntries.scaled(e, PropEntries.unit(sets[k], this.height, 'height')));
    const groups = PropTiles.create(terrain.grid, tx, tz, this.tile, (x, z, out) => Biomes.cover(terrain, x, z, out, 'grass'), scaled, this.layers, {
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
      PropTiles.splitVariants(g, set.lods.length).forEach((v, variant) => {
        if (!v.count) return;
        const draw = PropDraws.create(this.gl, this.parent!, set, variant, v.data, v.count, { name: `Grass ${tx},${tz}`, wind: this.wind, shadows: false, lod: 0 });
        draw.renderer.statsGroup = 'grass';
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
    r.statsGroup = 'grass';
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