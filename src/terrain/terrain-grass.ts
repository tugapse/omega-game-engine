// Grass on a terrain: tufts of low-poly blades drawn as instances, only near
// the camera. The ground is cut into square tiles; the tiles within `radius`
// get their tufts (where the grass layers cover the ground, as the rules and
// the painting lay them), drawn by one instanced renderer each, and fewer of
// them further out: a tile's tufts are in a random order, so drawing the first
// ones thins it evenly. Tiles are made as the camera comes near and dropped as
// it goes; a tile is made again when its chunk's heights or painting change
// (grass/grass-field.ts). Near the camera short grass fills the ground between
// the tufts: the carpet.
import { vec3 } from 'gl-matrix';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { Color } from '../core/color';
import type { MeshData } from '../core/mesh';
import { INSTANCE_FLOATS } from '../core/render/instancing';
import { EngineQuality, TerrainQuality } from '../core/render/engine-quality';
import { Camera } from '../entities/camera';
import { LitMaterial } from '../materials/lit-material';
import { TerrainBehaviour } from './terrain-behaviour';
import { BUILTIN_PROP, PropLibrary, TerrainPropEntry } from './terrain-prop-entries';
import { MarkedKind, PaintedKinds } from './painted-kinds';
import { PropTiles } from './terrain-prop-tiles';
import { BladeBatches, GroundColor } from './grass/blade-batches';
import { BLADE_LEVELS, CARPET_PATCH, GrassBlades } from './grass/grass-blades';
import { GrassField, GrassPart } from './grass/grass-field';
import { BladeTufts, GrassDress, GrassHost, GrassLevel, PlainTufts, PropTufts, TuftLook, TuftLooks } from './grass/grass-parts';
import { GrassPatches } from './grass/grass-patches';
import { GrassSlope } from './grass/grass-slope';
import { GroundTint } from './grass/ground-tint';
import { KindGroup, KindGroups } from './grass/kind-groups';
import { GRASS_CHANNEL, GRASS_DENSITY, GRASS_PRESETS, DEFAULT_GRASS, DEFAULT_TUFT, GrassTuftOptions, GrassTiles } from './grass-tiles';
import { PropDraws } from './prop-draws';
import { PropEntries } from './prop-entries';
import { Biomes } from './terrain-biomes';

/** A kind of grass: its tuft's shape, its size, its colours and its share where kinds mix. */
export interface GrassKind extends MarkedKind {
  name: string;
  tuft: GrassTuftOptions;
  /** A tuft's height and width (m). */
  height: number;
  width: number;
  /**
   * A blade's width (m), in place of the tuft's `bladeWidth`: thin blades at levels of detail,
   * which take the colour and the slope of their ground. Kinds saved without it are drawn as they were.
   */
  blade?: number;
  /** The blades' colour (0 to 1). */
  color: [number, number, number];
  /** How much darker the foot is (0 to 1). */
  tipShade: number;
  /** A colour the tips turn towards, and how much (0 none). */
  tipColor: [number, number, number];
  tipAmount: number;
  /** Its share beside the other kinds (any positive number). */
  weight: number;
  /** The layers (indices) it grows on, in place of the grass's own: a lawn on one, a meadow on another. */
  layers?: number[];
  /** How many of its blades are dry (0 to 1): a few by default, better none on a lawn. Only for kinds with `blade`. */
  dry?: number;
}

/** A kind ready to draw: its mesh at every distance, or its levels of detail. */
interface DrawnKind extends MarkedKind { mesh: MeshData | null; levels: GrassLevel[]; dress: GrassDress; height: number; width: number; weight: number; layers?: number[] }

/** The dry blades of a kind that does not tell. */
const DRY_BLADES = 0.07;
/** The carpet's patches a square metre, a tile's side (m) and how many more of its tiles are made a frame. */
const CARPET = { density: 9, tile: 8, perFrame: 2 };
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
  /** Tufts a square metre where grass covers the ground fully (0 for none), in front of the camera: fewer further away. */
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
  tile = 12;
  /** Tiles made a frame. */
  perFrame = 2;
  /** Direction (x, z), strength (m at the tip) and speed. Set before the first tiles are made. */
  wind: [number, number, number, number] = [0.8, 0.6, 0.12, 1.6];
  /** How much darker the foot of a blade is than its tip. */
  tipShade = 0.55;
  /** Kinds of grass mixed in patches (copied when the tiles are made: change it and the tiles follow). */
  kinds: GrassKind[] = [];
  /** 0 an even mix of the kinds, 1 clear patches of each. */
  patches = 0.7;
  /** Short grass between the tufts, near the camera: 0 none, 1 thick (none in scenes saved before it). */
  carpet = 1;
  /** Metres from the camera with it. */
  carpetRadius = 14;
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

  private readonly tufts = new GrassField();
  private readonly short = new GrassField();
  private readonly batches = new BladeBatches();
  private version = 0;
  private drawnKinds: DrawnKind[] = [];
  private kindsKey = '';
  private carpetDress: GrassDress | null = null;
  private carpetKey = '';
  private carpetMesh: MeshData | null = null;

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
    this.kinds = [structuredClone(GRASS_PRESETS[0])];
    this.density = GRASS_DENSITY;
    this._serializationIgnoreKeys.push('madeNow', 'gl', 'tufts', 'short', 'batches', 'version', 'material', 'mesh', 'center', 'drawnKinds', 'kindsKey', 'carpetDress', 'carpetKey', 'carpetMesh', 'library', 'entries');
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
    // What scenes from before these had.
    this.carpet = 0;
    this.kinds = [];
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
    return this.tufts.drawn + this.short.drawn;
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
    this.tufts.clear();
    this.short.clear();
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
    const terrain = this.terrain;
    if (!terrain || !this.parent?.scene) return;
    const eye = this.center ?? Camera.mainCamera?.transform.worldPosition;
    if (!eye) return;
    this.resolveKinds();
    const local = terrain.toLocal(eye), above = Math.max(0, local[1] - (terrain.grid.heightAt(local[0], local[2]) ?? local[1]));
    // The host's multipliers: a new density changes the tiles' key, so they are made again, `perFrame` a frame.
    const density = EngineQuality.scale(this.density, 'grassDensity');
    const radius = density > 0 ? EngineQuality.scale(this.radius, 'grassRadius') : 0, blades = this.hasBlades;
    const where = `${this.seed}:${this.layers.join(',')}:${this.water}:${this.autoFill}:${this.version}:${this.kindsKey}`;
    const view = { terrain, x: local[0], z: local[2], above, hold: this.holdDuringStrokes && terrain.history.isOpen };
    this.madeNow = this.tufts.refresh({
      ...view, radius, size: this.tile, perFrame: this.perFrame, key: `${where}:${density}:${radius}:${this.height}:${this.width}:${this.libraryKey}`,
      share: (d) => (blades ? GrassBlades.share(d, radius) : GrassTiles.falloff(d, radius)), make: (tx, tz) => this.make(terrain, tx, tz, density, radius),
    });
    const thick = density > 0 ? this.carpet * Math.min(1, EngineQuality.scale(1, 'grassDensity')) : 0, reach = thick > 0 ? Math.min(this.carpetRadius, radius) : 0;
    this.madeNow += this.short.refresh({
      ...view, radius: reach, size: CARPET.tile, perFrame: this.perFrame * CARPET.perFrame, key: `${where}:${thick}:${reach}:${this.libraryKey}`,
      share: () => 1, make: (tx, tz) => this.makeCarpet(terrain, tx, tz, thick, reach),
    });
  }

  /**
   * Cleans up all associated grass tiles and entities when the behaviour is destroyed.
   */
  override destroy(): void {
    this.tufts.clear();
    this.short.clear();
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
    this.carpetDress = null;
    if (!this.kinds.length) {
      const dress: GrassDress = { material: this.material, tipShade: this.tipShade, tipColor: [0, 0, 0, 0], dry: 0 };
      this.drawnKinds = [{ mesh: this.mesh, levels: [], dress, height: this.height, width: this.width, weight: 1 }];
      return;
    }
    this.drawnKinds = this.kinds.map((k) => ({
      mesh: k.blade ? null : GrassTiles.tuft(k.tuft), levels: k.blade ? TerrainGrassBehaviour.levels(k, k.blade) : [], height: k.height, width: k.width, weight: k.weight, layers: k.layers, mark: k.mark,
      dress: TerrainGrassBehaviour.dress(k.color, Math.max(0.001, k.tipShade), [k.tipColor[0], k.tipColor[1], k.tipColor[2], k.tipAmount], k.dry),
    }));
  }

  private static dress(color: readonly number[], tipShade: number, tipColor: GrassDress['tipColor'], dry = DRY_BLADES): GrassDress {
    const material = new LitMaterial();
    material.color = new Color(color[0], color[1], color[2], 1);
    material.specularStrength = 0.05;
    material.roughness = 0.9;
    return { material, tipShade, tipColor, dry };
  }

  /** A kind's meshes; the distances are those of a reach of 60 m, and `make` fits them to the grass's own. */
  private static levels(k: GrassKind, blade: number): GrassLevel[] {
    return BLADE_LEVELS.map((l, i) => ({
      mesh: GrassBlades.tuft({ ...DEFAULT_TUFT, ...k.tuft }, blade / 2 / Math.max(k.width, 0.01), l), from: i ? BLADE_LEVELS[i - 1].to : 0, to: l.to,
    }));
  }

  private get enabledEntries(): TerrainPropEntry[] {
    return this.entries.filter((e) => e.enabled);
  }

  /** Whether some of it has levels of detail of its own: it thins out sooner. */
  private get hasBlades(): boolean {
    const enabled = this.enabledEntries;
    return enabled.length ? enabled.some((e) => e.asset.startsWith(BUILTIN_PROP) || !!this.library.get(e.asset)?.header.metres) : this.drawnKinds.some((k) => !k.mesh);
  }

  /** What a tile draws, each kind on its own when they are mixed. */
  private make(terrain: TerrainBehaviour, tx: number, tz: number, density: number, radius: number): GrassPart[] {
    const enabled = this.enabledEntries;
    if (enabled.length) return this.makeFromEntries(terrain, tx, tz, density, radius, enabled);
    return KindGroups.of(this.drawnKinds, this.layers).flatMap((group, i) => this.makeGroup(terrain, tx, tz, density, radius, group, this.seed + i * 131));
  }

  /** The tufts of the kinds that grow over the same layers. */
  private makeGroup(terrain: TerrainBehaviour, tx: number, tz: number, density: number, radius: number, { kinds, layers }: KindGroup<DrawnKind>, seed: number): GrassPart[] {
    const single = kinds.length === 1;
    const { data, count } = GrassTiles.create(terrain.grid, tx, tz, this.tile, (x, z, out) => Biomes.cover(terrain, x, z, out, 'grass'), {
      seed, density, layers, water: this.water, fill: this.autoFill, kinds: { here: kinds, all: this.drawnKinds },
      height: single ? kinds[0].height : 1, width: single ? kinds[0].width : 1,
    });
    const groups = single ? [{ data, count }] : GrassTiles.split(data, count, kinds, seed, this.patches, (x, z) => PaintedKinds.chosen(terrain.grid.plantKindAt(x, z, GRASS_CHANNEL), kinds));
    return groups.flatMap((g, k) => (g.count ? [this.kindPart(terrain, kinds[k], g.data, g.count, radius, this.groundAt(terrain, tx, tz, this.tile, layers))] : []));
  }

  /** The short grass of a tile, in the colours of the kinds together. */
  private makeCarpet(terrain: TerrainBehaviour, tx: number, tz: number, thick: number, reach: number): GrassPart[] {
    const { data, count } = GrassTiles.create(terrain.grid, tx, tz, CARPET.tile, (x, z, out) => Biomes.cover(terrain, x, z, out, 'grass'), {
      seed: this.seed + 77, density: CARPET.density * thick, layers: this.layers, water: this.water, fill: this.autoFill, height: CARPET_PATCH.height, width: CARPET_PATCH.reach,
    });
    if (!count) return [];
    GrassPatches.write(data, count, this.seed);
    GrassSlope.write(terrain.grid, data, count);
    const levels = [{ mesh: (this.carpetMesh ??= GrassBlades.carpet()), from: 0, to: Infinity }];
    return [new BladeTufts(this.host, levels, TuftLooks.dyed(this.dressCarpet()), data, count, [reach * 0.55, reach], this.groundAt(terrain, tx, tz, CARPET.tile))];
  }

  /** Its colour is that of the grass around it. */
  private dressCarpet(): GrassDress {
    const key = this.libraryKey;
    if (!this.carpetDress || this.carpetKey !== key) this.carpetDress = this.carpetOfProps() ?? this.carpetOfKinds();
    this.carpetKey = key;
    return this.carpetDress;
  }

  private carpetOfProps(): GrassDress | null {
    const props = this.enabledEntries.flatMap((e) => {
      const tint = e.asset.startsWith(BUILTIN_PROP) ? null : this.library.get(e.asset)?.header.tint;
      return tint ? [{ tint, weight: e.weight }] : [];
    });
    const all = props.reduce((n, p) => n + p.weight, 0);
    if (!all) return null;
    const color = [0, 1, 2].map((c) => props.reduce((n, p) => n + p.tint[c] * p.weight, 0) / all);
    return TerrainGrassBehaviour.dress(color, 0.25, [color[0], color[1], color[2], 0]);
  }

  private carpetOfKinds(): GrassDress {
    // It grows on the grass's own layers, among the kinds that do.
    const there = this.drawnKinds.filter((k) => !k.layers?.length), kinds = there.length ? there : this.drawnKinds, all = kinds.reduce((n, k) => n + k.weight, 0) || 1, mean = (of: (d: GrassDress) => number) => kinds.reduce((n, k) => n + of(k.dress) * k.weight, 0) / all;
    const color = [mean((d) => d.material.color.r), mean((d) => d.material.color.g), mean((d) => d.material.color.b)];
    return TerrainGrassBehaviour.dress(color, 0.25, [mean((d) => d.tipColor[0]), mean((d) => d.tipColor[1]), mean((d) => d.tipColor[2]), mean((d) => d.tipColor[3]) * 0.5], mean((d) => d.dry));
  }

  /** The colour of the ground of a tile, as its layers look when it is asked for. */
  private groundAt(terrain: TerrainBehaviour, tx: number, tz: number, size: number, layers: readonly number[] = this.layers): () => GroundColor {
    const m = terrain.material, sum = new Float32Array(8), one = new Float32Array(8);
    for (const [u, v] of [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]]) terrain.layerWeightsAt((tx + u) * size, (tz + v) * size, one).forEach((w, i) => { sum[i] += w; });
    // That of the grass's own layers where there are any: at an edge it is on them.
    const own = sum.map((w, i) => (layers.includes(i) ? w : 0)), weights = own.some((w) => w > 0.05) ? own : sum;
    let stamp = '', ground: GroundColor = [0, 0, 0, 0];
    return () => {
      const now = m.groundStamp;
      if (now !== stamp) {
        const [r, g, b] = GroundTint.mix(m.layers.map((_, i) => m.groundColor(i)), weights) ?? [0.04, 0.07, 0.01];
        stamp = now;
        ground = [r, g, b, m.macroVariation];
      }
      return ground;
    };
  }

  private get host(): GrassHost {
    return { gl: this.gl, parent: this.parent!, wind: this.wind, batches: this.batches };
  }

  /**
   * A tile from the library: each entry where its layers, heights and slope
   * suit, drawn from its prop (by variant, at the level of detail for the
   * distance) or, for `builtin:` entries, as a built-in tuft.
   */
  private makeFromEntries(terrain: TerrainBehaviour, tx: number, tz: number, density: number, radius: number, enabled: TerrainPropEntry[]): GrassPart[] {
    const sets = enabled.map((e) => (e.asset.startsWith(BUILTIN_PROP) ? null : this.library.get(e.asset)));
    // As tall as they say at size 1, or else as the behaviour's tufts; built-in kinds are sized below.
    const scaled = enabled.map((e, k) => PropEntries.scaled(e, PropEntries.unit(sets[k], sets[k]?.header.metres ?? this.height, 'height')));
    const groups = PropTiles.create(terrain.grid, tx, tz, this.tile, (x, z, out) => Biomes.cover(terrain, x, z, out, 'grass'), scaled, this.layers, {
      seed: this.seed, density, water: this.water, shore: 0.1, fill: this.autoFill, channel: GRASS_CHANNEL, clusters: 0,
      smallMostly: false, tint: [0.35, 0.65], sinks: sets.map((set) => (set ? set.header.footprint.sink : 0.03)),
    });
    const parts: GrassPart[] = [], ground = this.groundAt(terrain, tx, tz, this.tile);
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
        parts.push(this.kindPart(terrain, kind, g.data, g.count, radius, ground));
        return;
      }
      if (!set?.lods.length) return;
      PropTiles.splitVariants(g, set.lods.length).forEach((v, variant) => {
        if (!v.count) return;
        if (set.header.metres) {
          const levels = TuftLooks.levels(set, variant, radius);
          parts.push(this.bladePart(terrain, levels, TuftLooks.baked(set), v.data, v.count, radius, ground));
          return;
        }
        const draw = PropDraws.create(this.gl, this.parent!, set, variant, v.data, v.count, { name: `Grass ${tx},${tz}`, wind: this.wind, shadows: false, lod: 0 });
        parts.push(new PropTufts(this.host, draw, v.count));
      });
    });
    return parts;
  }

  /** Built-in tufts of one kind on a tile. */
  private kindPart(terrain: TerrainBehaviour, kind: DrawnKind, data: Float32Array, count: number, radius: number, ground: () => GroundColor): GrassPart {
    const look = TuftLooks.dyed(kind.dress), k = radius / 60;
    if (kind.mesh) return new PlainTufts(this.host, kind.mesh, look, data, count);
    return this.bladePart(terrain, kind.levels.map((l) => ({ mesh: l.mesh, from: l.from * k, to: l.to * k })), look, data, count, radius, ground);
  }

  /** Tufts at their levels of detail, on the slope and in the colour of their ground. */
  private bladePart(terrain: TerrainBehaviour, levels: GrassLevel[], look: TuftLook, data: Float32Array, count: number, radius: number, ground: () => GroundColor): GrassPart {
    GrassPatches.write(data, count, this.seed);
    GrassSlope.write(terrain.grid, data, count);
    return new BladeTufts(this.host, levels, look, data, count, [radius * 0.7, radius], ground);
  }

  /** Changes with the entries and as their props load: the tiles are made again then. */
  private get libraryKey(): string {
    return this.enabledEntries.length ? `${JSON.stringify(this.entries)}:${this.library.version}` : '';
  }
}
