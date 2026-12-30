// Plants on a terrain: species scattered per chunk (terrain-scatter.ts) where
// their layers cover the ground, built again when a chunk's heights, painting or
// the numbers change, and drawn by a PlantField: only what each view sees.
import { vec3 } from 'gl-matrix';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { INSTANCE_FLOATS, Instancing } from '../core/render/instancing';
import { EngineQuality, TerrainQuality } from '../core/render/engine-quality';
import { MeshData } from '../core/mesh';
import { LitMaterial } from '../materials/lit-material';
import { LitShader } from '../shaders/lit-shader';
import { TerrainBehaviour } from './terrain-behaviour';
import { TerrainGrid } from './terrain-data';
import { DEFAULT_SCATTER, ScatterItem, ScatterOptions, ScatterSpecies, TerrainScatter } from './terrain-scatter';
import { PropSet } from '../props/prop-set';
import {
  BUILTIN_PROP, ENTRY_VARIANTS, PropLibrary, TerrainPropEntry, PROP_METRES,
} from './terrain-prop-entries';
import { BuiltinTrees } from './builtin-trees';
import { PropDraws } from './prop-draws';
import { PackedPlant, PlantCells, PlantField, PlantGroup, TREE_CELL } from './plants';
import { PropEntries } from './prop-entries';
import { Biomes } from './terrain-biomes';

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

/** The ball plants made of parts are lit as, in plant units. */
const PLANT_BALL = { center: 0.55, radius: 1, height: 0.45 };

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
 * @interface ChunkPlants
 * @description The plants scattered on a chunk; the field draws them.
 */
interface ChunkPlants { key: string; items: ScatterItem[] }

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
  /** Far away, draws props as crossed planes with photographs of them instead of their meshes. */
  impostors = true;
  /** Lights each tree as a ball, with normals from the centre of its crown: even light, whatever way its leaves (or planes) are turned. */
  roundLight = false;
  /** No plants beyond this distance (m); they thin out over its last quarter. 0: no limit. */
  drawDistance = 0;
  /** Wind for props baked with wind (direction x, z, strength in m, speed), or null for still trees. */
  wind: [number, number, number, number] | null = [0.8, 0.6, 0.25, 0.9];

  private readonly chunks = new Map<string, ChunkPlants>();
  private speciesVersion = 0;
  /** Draws them all; made with the first chunk. */
  private field: PlantField | null = null;
  /** The looks in use, by species, variant and part; new ones when `looksKey` changes. */
  private readonly looks = new Map<string, PlantGroup>();
  private looksKey = '';
  private generation = 0;
  private readonly cover = new Float32Array(8);
  private library: PropLibrary;
  /** The species scattered now: `species`, or the enabled entries'. */
  private scattered: VegetationSpecies[] = [];

  /**
   * Constructs the vegetation behaviour.
   * @param gl The WebGL2RenderingContext.
   * @param species Optional array of species to use; defaults to BuiltinTrees.species().
   */
  constructor(public gl: WebGL2RenderingContext, species?: VegetationSpecies[]) {
    super();
    this.species = species ?? BuiltinTrees.species();
    this.library = new PropLibrary(gl);
    this._serializationIgnoreKeys.push('madeNow', 'resolvedFor', 'resolvedFrom', 'gl', 'species', 'chunks', 'speciesVersion', 'cover', 'library', 'scattered', 'entries', 'wind', 'field', 'looks', 'looksKey', 'generation');
  }

  /**
   * Serializes the entity state to JSON, including automatically managed properties.
   * @returns A JsonSerializedData object containing the entity's state.
   */
  override toJsonObject(): JsonSerializedData {
    return { ...super.toJsonObject(), ...this.serializeAutomatically(), entries: PropEntries.write(this.entries), wind: this.wind ? [...this.wind] : null };
  }

  /**
   * Deserializes the entity state from JSON, including automatically managed properties.
   * @param jsonObject The JsonSerializedData object to load from.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { entries, wind, ...rest } = jsonObject as { entries?: unknown; wind?: unknown } & JsonSerializedData;
    this.deserializeAutomatically(rest);
    this.entries = PropEntries.read(entries);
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
   * The species of the plants that grew: `species`, or one for each enabled
   * entry of the library. `ScatterItem.species` is an index into it. A prop's
   * size is only known once its file is here: see `whenLoaded`.
   */
  get grown(): readonly VegetationSpecies[] {
    return this.scattered;
  }

  /** Waits for the props of the library; `refresh` then plants them with their sizes. */
  whenLoaded(): Promise<void> {
    return this.library.ready(this.entries.filter((e) => e.enabled).map((e) => e.asset));
  }

  /**
   * Increments the species version, forcing a rebuild of all chunks on the next update cycle.
   */
  rebuild(): void {
    this.speciesVersion++;
  }

  /** What `scattered` was worked out for. */
  private resolvedFor = '';
  private resolvedFrom: VegetationSpecies[] | null = null;

  /** Tiles made by the last refresh. */
  private madeNow = 0;

  /** Behind a loading screen: tiles until none is missing. */
  override prepareToShow(): boolean {
    this.refresh();
    return !this.madeNow;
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
    this.madeNow = 0;
    const terrain = this.terrain, scene = this.parent?.scene;
    if (!terrain || !scene) return;
    if (this.holdDuringStrokes && terrain.history.isOpen) return;
    const field = (this.field ??= new PlantField(this.gl, this.parent!));
    field.options.castShadows = this.shadowsNow;
    field.options.drawDistance = this.drawDistance;
    // The host's tree density changes the key: the chunks are scattered again, `limit` a frame.
    const density = Math.min(EngineQuality.scale(this.density, 'treeDensity'), 1);
    const options: Partial<ScatterOptions> = { seed: this.seed, density, cell: this.cell, water: this.water, woods: this.woods, open: this.open, fill: this.autoFill };
    const numbers = `${this.seed}:${density}:${this.cell}:${this.water}:${this.woods}:${this.open}:${this.autoFill}:${this.speciesVersion}:${this.impostors}:${this.roundLight}:${this.libraryKey}`;
    // Worked out again only when something they come from changed, not every frame.
    if (numbers !== this.resolvedFor || this.species !== this.resolvedFrom) {
      this.resolveSpecies();
      this.resolvedFor = numbers;
      this.resolvedFrom = this.species;
    }
    const species = this.scattered;
    const present = new Set<string>();
    let built = 0;
    for (const c of terrain.grid.all()) {
      const id = TerrainGrid.key(c.cx, c.cz);
      present.add(id);
      const key = `${c.heightVersion}:${c.splatVersion}:${c.plantsVersion}:${c.biomeVersion}:${numbers}`;
      const old = this.chunks.get(id);
      if (old?.key === key || built >= limit) continue;
      built++;
        this.madeNow++;
      const items = TerrainScatter.place(terrain.grid, c, species, (x, z, out) => Biomes.cover(terrain, x, z, out, 'trees'), options);
      this.chunks.set(id, { key, items });
      field.set(id, PlantCells.cut(this.pack(items), TREE_CELL));
    }
    for (const id of [...this.chunks.keys()]) {
      if (present.has(id)) continue;
      this.chunks.delete(id);
      field.set(id, []);
    }
    field.settle();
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
    this.field?.destroy();
    this.field = null;
    this.chunks.clear();
    super.destroy();
  }

  /**
   * A chunk's plants as instances, each with its look.
   * @param items The plants scattered on it.
   */
  private pack(items: readonly ScatterItem[]): PackedPlant[] {
    const key = `${this.speciesVersion}:${this.libraryKey}:${this.wind?.join()}:${this.impostors}:${this.roundLight}`;
    if (key !== this.looksKey) {
      this.looksKey = key;
      this.looks.clear();
      this.generation++;
    }
    const plants: PackedPlant[] = [];
    for (const it of items) {
      const s = this.scattered[it.species];
      // A little lighter or darker each, from where it stands.
      const tint = 0.42 + 0.16 * ((Math.sin(it.x * 12.9898 + it.z * 78.233) * 43758.5453) % 1 + 1) % 1;
      const data = new Float32Array(INSTANCE_FLOATS);
      if (s.prop) {
        const set = this.library.get(s.prop);
        if (!set?.lods.length) continue;
        Instancing.pack(data, 0, it.x, it.y - set.header.footprint.sink * it.scale, it.z, it.turn, it.scale, it.scale, tint, it.x * 0.37 + it.z * 0.21);
        plants.push({ group: this.propLook(it.species, it.variant % set.lods.length, set), data });
        continue;
      }
      Instancing.pack(data, 0, it.x, it.y, it.z, it.turn, s.radius * it.scale, s.height * it.scale, tint);
      s.parts.forEach((part, k) => plants.push({ group: this.partLook(it.species, k, part, it.variant % part.materials.length), data }));
    }
    return plants;
  }

  /** The look of a prop's variant. */
  private propLook(species: number, variant: number, set: PropSet): PlantGroup {
    return this.lookFor(`${species}:${variant}`, (key) => PropDraws.group(this.gl, key, set, variant, this));
  }

  /** The look of one part of a plant made of meshes. */
  private partLook(species: number, k: number, part: VegetationPart, variant: number): PlantGroup {
    const material = part.materials[variant];
    return this.lookFor(`${species}:${k}:${part.materials.indexOf(material)}`, (key) => ({
      key, levels: [part.mesh], distances: [], shadows: true,
      dress: (r) => {
        const shader = new LitShader(this.gl, material);
        // One program for every renderer of a part: compiled once.
        shader.shareProgram = true;
        r.shader = shader;
        if (this.roundLight) r.roundLight = PLANT_BALL;
      },
    }));
  }

  private lookFor(id: string, make: (key: string) => PlantGroup): PlantGroup {
    let look = this.looks.get(id);
    if (!look) this.looks.set(id, (look = make(`${this.generation}:${id}`)));
    return look;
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
    const builtins = BuiltinTrees.species();
    this.scattered = enabled.map((e) => {
      const rules = { mark: e.mark, weight: e.weight, heights: e.heights, fade: e.heights ? 6 : undefined, maxSlope: e.slope, scale: e.size };
      if (e.asset.startsWith(BUILTIN_PROP)) {
        const b = builtins[BUILTIN_TREES[e.asset.slice(BUILTIN_PROP.length)] ?? 1];
        return { ...b, ...rules, heights: e.heights ?? b.heights, fade: e.heights ? 6 : b.fade, layers: e.layers.length ? e.layers : b.layers };
      }
      const set = this.library.get(e.asset), f = set?.header.footprint;
      return {
        ...rules, scale: PropEntries.scaled(e, PropEntries.unit(set, set?.header.metres ?? PROP_METRES.tree, 'height')).size, name: e.asset, prop: e.asset, layers: e.layers.length ? e.layers : TREE_LAYERS, variants: ENTRY_VARIANTS,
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
}
