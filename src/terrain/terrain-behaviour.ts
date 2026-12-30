/**
 * TerrainBehaviour manages the entire terrain system, including chunk rendering,
 * heightmap manipulation, biome generation, cave carving, and physics collision.
 * It handles the lifecycle of terrain data, allowing for complex world editing
 * operations like sculpting, painting, and digging.
 */
// A terrain on an entity: the grid of chunks, a child entity drawing each one
// (made at run time, never saved), heights and normals in world space, and
// the settings and chunks saved with the scene.
import { mat4, vec3 } from 'gl-matrix';
import { EntityBehaviour } from '../behaviours/entity-behaviour';
import { SceneEntity } from '../entities/entity';
import { JsonSerializedData } from '../interfaces/json-serialized-data';
import { ColliderBehaviour } from '../physics/collider-behaviour';
import { PhysicsWorld } from '../physics/physics-world';
import { Shader } from '../shaders/shader';
import { DEFAULT_TERRAIN_SETTINGS, MAX_TERRAIN_LAYERS, TerrainChunkData, TerrainGrid, TerrainSettings } from './terrain-data';
import { BrushSettings, HistoryValue, PlantPaintMode, SculptTool, StrokeKind, TerrainHistory, TerrainBrush } from './terrain-brush';
import { ReliefFieldOptions, TerrainRelief } from './terrain-noise';
import { BIOME_MAP_SIZE, MAX_BIOMES, Biomes } from './terrain-biomes';
import { CaveBox, TerrainCave, CaveShape } from './terrain-cave';
import { MeshRendererBehaviour } from '../behaviours/renderer/mesh-renderer-behaviour';
import { Mesh, MeshData } from '../core/mesh';
import { TerrainChunkRenderer } from './terrain-chunk-renderer';
import { EROSION, HydraulicErosion } from './terrain-erosion';
import { StampShape, TerrainShaping } from './terrain-shapes';
import { TerrainMaterial } from './terrain-material';
import { TerrainShader } from './terrain-shader';
import { TerrainQuality } from '../core/render/engine-quality';
import { TerrainHeights } from './terrain-heights';
import { PLANT_CHANNELS, OLD_PLANT_CHANNELS, PLANTS_NEUTRAL, PlantChannel, PlantChannels } from './plant-channels';
import { RuleNoise } from './rule-noise';
import { TerrainLayers } from './terrain-rules';
import { TerrainGrowth } from './terrain-grow';
import { Heightmaps } from './terrain-heightmap';
import { ChunkMesh } from './terrain-mesh';
import { CaveMesher } from './cave-mesher';
import { TerrainBytes } from './terrain-bytes';
import { TerrainMasks } from './terrain-masks';

/** A chunk as saved: its cell and its data in base64 (16-bit heights, RGBA splats). */
export interface SavedTerrainChunk {
  cx: number;
  cz: number;
  heights: string;
  splat?: [string, string];
  /** The holes, one bit per cell (row by row along z, low bit first); absent when there are none. */
  holes?: string;
  /** The painted plants (TerrainChunkData.plants); absent when none are painted. */
  plants?: string;
  /** Which ones they are (TerrainChunkData.plantKinds); absent when none was chosen. */
  plantKinds?: string;
  /** The chunk's own biome (TerrainChunkData.biome); absent for none. */
  biome?: number;
}

/**
 * Manages the terrain data, rendering, and editing capabilities for a terrain entity.
 * It handles grid management, material properties, LOD, biome calculations,
 * and complex modifications like cave carving and brush strokes.
 */
export class TerrainBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainBehaviour';

  /**
   * Creates a new TerrainBehaviour instance.
   * @param gl The WebGL2 rendering context.
   * @returns A new TerrainBehaviour instance.
   */
  static override instanciate(gl: WebGL2RenderingContext): TerrainBehaviour {
    return new TerrainBehaviour(gl);
  }

  public grid: TerrainGrid;
  /** The material every chunk is drawn with: its layers, rules and blending. */
  public material: TerrainMaterial;
  /** Distances (m) at which chunks drop to levels of detail 1, 2 and 3, as multiples of a chunk's size. */
  public lodDistances: number[] = [1, 2, 4];
  /** Multiplies the level-of-detail distances (lower on slow devices). */
  public lodBias = 1;
  /** Whether the chunks cast shadows. */
  public castShadows = true;
  /**
   * Gives each chunk a heightfield collider in PhysicsWorld.main (when there
   * is one), made again once a stroke ends. A chunk with holes gets a
   * triangle mesh without them instead (a heightfield cannot have holes).
   */
  public colliders = true;
  /** Friction of the ground's colliders. */
  public friction = 0.8;

  /** Undo and redo of brush strokes. */
  public history = new TerrainHistory();

  /**
   * The caves under the ground (terrain space). Change them with addCave and
   * removeCave (undone like strokes), or replace the list and the terrain
   * follows on its next update. Each cave cuts its holes and gets a mesh and
   * a collider, made again only when it or the ground over it changes. The
   * holes of a chunk a cave touches are the caves' own: holes cut by hand
   * there are replaced.
   */
  public caves: TerrainCave[] = [];
  /**
   * The grid a cave's mesh is made on (m): finer is smoother and slower. A
   * wide cave uses a coarser one, at least a 24th of its widest radius.
   */
  public caveSpacing = 0.5;
  /**
   * The relief the ground was last generated with (saved with the scene), or
   * null: editors show it again, and new chunks can carry it on.
   */
  public relief: ReliefFieldOptions | null = null;

  private readonly chunkEntities = new Map<string, SceneEntity>();
  private readonly colliderVersions = new Map<SceneEntity, number>();
  private readonly caveStates = new Map<TerrainCave, { entity: SceneEntity | null; shape: string; versions: string; ground: number; box: CaveBox }>();
  /** What refreshCaves last saw (caveSignature), to skip it while nothing changes. */
  private caveSeen = NaN;
  private static readonly CAVES: HistoryValue = {
    get: (owner) => TerrainBehaviour.cloneCaves((owner as TerrainBehaviour).caves),
    set: (value, owner) => { (owner as TerrainBehaviour).caves = value as TerrainCave[]; },
  };
  private static readonly RELIEF: HistoryValue = {
    get: (owner) => (owner as TerrainBehaviour).relief,
    set: (value, owner) => { (owner as TerrainBehaviour).relief = value as ReliefFieldOptions | null; },
  };
  private pending: SavedTerrainChunk[] | null = null;
  /** What refreshBiomes last saw, to skip it while nothing changes. */
  private biomeSeen = '';
  private biomeRelief: ReliefFieldOptions | null | undefined = undefined;
  private biomeStamp = 0;

  /**
   * Constructs the TerrainBehaviour.
   * @param gl The WebGL2 rendering context.
   * @param settings The terrain settings, defaulting to DEFAULT_TERRAIN_SETTINGS.
   */
  constructor(public gl: WebGL2RenderingContext, settings: TerrainSettings = { ...DEFAULT_TERRAIN_SETTINGS }) {
    super();
    this.grid = new TerrainGrid(settings);
    this.material = new TerrainMaterial();
    this._serializationIgnoreKeys.push('gl', 'grid', 'material', 'chunkEntities', 'pending', 'history', 'colliderVersions', 'caves', 'caveStates', 'scratchNormal', 'scratchWorld', 'scratchWeights', 'relief', 'biomeSeen', 'biomeRelief', 'biomeStamp', 'scratchBiomes');
  }

  /**
   * Gets the current terrain settings from the grid.
   * @returns The TerrainSettings object.
   */
  get settings(): TerrainSettings {
    return this.grid.settings;
  }

  /**
   * Initializes the terrain behaviour. If no chunks are pending, it initializes
   * with one flat chunk.
   * @returns True if initialization was successful.
   */
  override initialize(): boolean {
    // A new terrain (not loaded) starts with one flat chunk.
    if (!this.pending && this.grid.count === 0) this.grid.add(0, 0);
    const ok = super.initialize();
    this.sync();
    return ok;
  }

  /** Behind a loading screen: its chunks, biomes, caves and colliders. */
  override prepareToShow(): boolean {
    this.catchUp();
    return true;
  }

  /**
   * Updates the terrain state every frame. This includes syncing entities,
   * refreshing biome maps, cave meshes, and physics colliders.
   * @param elapsed The time elapsed since the last update in seconds.
   */
  override update(elapsed: number): void {
    super.update(elapsed);
    this.catchUp();
  }

  /** Brings what is made from the terrain up to date. */
  private catchUp(): void {
    this.sync();
    this.refreshBiomes();
    this.refreshCaves();
    this.refreshColliders();
  }

  // ---- Biomes ----

  /**
   * Increments the biome stamp when the relief's biome data is changed in place.
   * This forces a biome recalculation on the next update.
   */
  biomesChanged(): void {
    this.biomeStamp++;
  }

  /**
   * Recalculates the biome maps for all chunks based on the current relief settings
   * and chunk biomes. This is skipped if the signature hasn't changed and no
   * force flag is provided.
   * @param force If true, recalculation occurs regardless of signature match.
   */
  refreshBiomes(force = false): void {
    let sig = `${this.biomeStamp}|${this.material.layers.length}|${this.material.version}`;
    let missing = false;
    for (const c of this.grid.all()) { sig += `;${c.cx},${c.cz},${c.biome}`; missing ||= !c.biomeMap; }
    // Chunks loaded again (new objects, same cells) have no map yet.
    const stale = missing && this.hasBiomes;
    if (!force && !stale && this.relief === this.biomeRelief && sig === this.biomeSeen) return;
    this.biomeSeen = sig;
    this.biomeRelief = this.relief;
    const options = this.relief?.biomes && this.relief.biomes.biomes.length ? this.relief.biomes : null;
    this.material.biomeLayers = Biomes.packLayers(options, this.material.layers.length, this.material.biomeLayers);
    const weights = options ? TerrainRelief.field(this.relief!, Heightmaps.areaOf(this.grid), null, this.grid.biomeOverrides()).biomes : null;
    const n = BIOME_MAP_SIZE, w = new Float32Array(MAX_BIOMES);
    for (const c of this.grid.all()) {
      if (!weights) {
        if (c.biomeMap) { c.biomeMap = null; c.biomeVersion++; }
        continue;
      }
      const map = c.biomeMap ?? new Uint8Array(n * n * 4);
      const step = c.size / (n - 1);
      for (let j = 0; j < n; j++) {
        for (let i = 0; i < n; i++) {
          weights(c.originX + i * step, c.originZ + j * step, w);
          const k = (j * n + i) * 4;
          for (let b = 0; b < 4; b++) map[k + b] = Math.round(w[b] * 255);
        }
      }
      c.biomeMap = map;
      c.biomeVersion++;
    }
  }

  /**
   * Checks if the terrain has any biome data defined in the relief settings.
   * @returns True if biomes are present.
   */
  get hasBiomes(): boolean {
    return !!this.relief?.biomes?.biomes.length;
  }

  /**
   * Sets the biome for a specific chunk cell.
   * @param cx The chunk X coordinate.
   * @param cz The chunk Z coordinate.
   * @param biome The biome ID to set (must be >= 0 and < MAX_BIOMES, otherwise -1 is used).
   */
  setChunkBiome(cx: number, cz: number, biome: number): void {
    const c = this.grid.get(cx, cz);
    if (!c) return;
    c.biome = biome >= 0 && biome < MAX_BIOMES ? Math.floor(biome) : -1;
  }

  /**
   * Retrieves the biome weights at a specific world point (x, z).
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @param out An array to store the resulting biome weights (must be of size MAX_BIOMES).
   * @returns The calculated biome weights array, or null if no biome map is available for the cell.
   */
  biomeWeightsAt(x: number, z: number, out: Float32Array = new Float32Array(MAX_BIOMES)): Float32Array | null {
    const [cx, cz] = this.grid.cellAt(x, z);
    const c = this.grid.get(cx, cz);
    if (!c?.biomeMap) return null;
    const n = BIOME_MAP_SIZE;
    const u = Math.min(Math.max((x - c.originX) / c.size, 0), 1) * (n - 1);
    const v = Math.min(Math.max((z - c.originZ) / c.size, 0), 1) * (n - 1);
    const i0 = Math.min(Math.floor(u), n - 2), j0 = Math.min(Math.floor(v), n - 2);
    const fu = u - i0, fv = v - j0, m = c.biomeMap;
    for (let b = 0; b < MAX_BIOMES; b++) {
      const at = (i: number, j: number) => m[(j * n + i) * 4 + b];
      const top = at(i0, j0) + (at(i0 + 1, j0) - at(i0, j0)) * fu;
      const bottom = at(i0, j0 + 1) + (at(i0 + 1, j0 + 1) - at(i0, j0 + 1)) * fu;
      out[b] = (top + (bottom - top) * fv) / 255;
    }
    return out;
  }

  /**
   * Calculates the density of plant growth at a world point based on biome weights.
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @param channel The plant channel ('trees' or 'grass') to check density for.
   * @returns The density value (0 to 1).
   */
  plantDensityAt(x: number, z: number, channel: PlantChannel): number {
    const biomes = this.relief?.biomes?.biomes;
    if (!biomes?.length) return 1;
    const w = this.biomeWeightsAt(x, z, this.scratchBiomes);
    if (!w) return 1;
    let d = 0;
    for (let k = 0; k < Math.min(biomes.length, MAX_BIOMES); k++) d += w[k] * Math.min(Math.max(channel === 'trees' || channel === 'rocks' ? biomes[k].trees : biomes[k].grass, 0), 1);
    return d;
  }

  private readonly scratchBiomes = new Float32Array(MAX_BIOMES);

  // ---- Caves ----

  /**
   * Adds a new cave to the terrain list. This operation is tracked in the history.
   * @param cave The TerrainCave object to add.
   */
  addCave(cave: TerrainCave): void {
    this.changeCaves((list) => [...list, cave]);
  }

  /**
   * Digs a pit at a specified world point.
   * @param point The world coordinates of the pit center.
   * @param radius The world radius of the pit.
   * @param depth The depth of the pit below the ground.
   * @param rough Roughness factor for the cave walls (0 to 1).
   * @param seed Random seed for cave generation.
   * @returns The newly created TerrainCave object.
   */
  addPit(point: vec3, radius: number, depth: number, rough = 0.5, seed = 1): TerrainCave {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const r = radius / scale, d = depth / (this.transform.worldScale?.[1] || 1);
    const ground = this.grid.heightAt(local[0], local[2]) ?? local[1];
    let top = ground;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      top = Math.max(top, this.grid.heightAt(local[0] + Math.cos(a) * r, local[2] + Math.sin(a) * r) ?? top);
    }
    const cave: TerrainCave = { ...CaveShape.pit(local[0], local[2], r, d, ground, top), rough, seed };
    this.addCave(cave);
    return cave;
  }

  /**
   * Digs a tunnel between two world points.
   * @param from The starting world point.
   * @param to The ending world point.
   * @param radius The world radius of the tunnel.
   * @param rough Roughness factor for the cave walls (0 to 1).
   * @param seed Random seed for cave generation.
   * @returns The newly created TerrainCave object.
   */
  addTunnel(from: vec3, to: vec3, radius: number, rough = 0.5, seed = 1): TerrainCave {
    const a = this.toLocal(from), b = this.toLocal(to);
    const r = Math.max(radius / (this.transform.worldScale?.[0] || 1), 0.5);
    let dx = b[0] - a[0], dz = b[2] - a[2];
    const flat = Math.hypot(dx, dz) || 1;
    dx /= flat; dz /= flat;
    const cave: TerrainCave = {
      nodes: [
        { x: a[0] - dx * r, y: a[1], z: a[2] - dz * r, r },
        { x: b[0], y: b[1], z: b[2], r },
      ],
      edges: [[0, 1]],
      rough,
      seed,
    };
    this.addCave(cave);
    return cave;
  }

  /**
   * Extends an existing cave by adding a new node and a tunnel segment to a world point.
   * @param cave The original cave to extend.
   * @param node The index of the node on the original cave to extend from.
   * @param to The world coordinates of the new node.
   * @param radius The world radius of the new tunnel segment.
   * @returns The new TerrainCave object that replaces the original in the list.
   */
  extendCave(cave: TerrainCave, node: number, to: vec3, radius: number): TerrainCave {
    const b = this.toLocal(to);
    const r = Math.max(radius / (this.transform.worldScale?.[0] || 1), 0.5);
    const next = TerrainBehaviour.cloneCaves([cave])[0];
    next.nodes.push({ x: b[0], y: b[1], z: b[2], r });
    next.edges.push([node, next.nodes.length - 1]);
    this.changeCaves((list) => list.map((c) => (c === cave ? next : c)));
    return next;
  }

  /**
   * Finds the nearest cave end point suitable for extending a tunnel from a given world point.
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @returns An object containing the nearest cave, the node index, and the world point, or undefined if none is found.
   */
  caveEndAt(x: number, z: number): { cave: TerrainCave; node: number; point: vec3 } | undefined {
    const local = this.toLocal(vec3.fromValues(x, this.transform.modelMatrix[13], z));
    let best: { cave: TerrainCave; node: number; score: number } | undefined;
    for (const cave of this.caves) {
      const degree = new Array(cave.nodes.length).fill(0);
      for (const [i, j] of cave.edges) { degree[i]++; degree[j]++; }
      cave.nodes.forEach((n, k) => {
        const d = Math.hypot(n.x - local[0], n.z - local[2]);
        if (d > n.r) return;
        // A mouth (the node behind the opening) is not an end to carry on from.
        if (k === 0 && cave.edges.length && degree[0] === 1) return;
        const score = d - (degree[k] <= 1 ? n.r : 0);
        if (!best || score < best.score) best = { cave, node: k, score };
      });
    }
    if (!best) return undefined;
    const n = best.cave.nodes[best.node];
    const point = vec3.transformMat4(vec3.create(), vec3.fromValues(n.x, n.y, n.z), this.transform.modelMatrix);
    return { cave: best.cave, node: best.node, point };
  }

  /**
   * Replaces a set of existing caves with a new cave, or merges caves.
   * @param next The new TerrainCave object to apply.
   * @param replaces An array of TerrainCave objects to remove/replace.
   */
  applyCave(next: TerrainCave, replaces: TerrainCave[] = []): void {
    this.changeCaves((list) => {
      const out = list.filter((c) => !replaces.includes(c));
      const at = list.findIndex((c) => replaces.includes(c));
      out.splice(at < 0 ? out.length : Math.min(at, out.length), 0, next);
      return out;
    });
  }

  /**
   * Removes a specific cave from the terrain list.
   * @param cave The TerrainCave object to remove.
   */
  removeCave(cave: TerrainCave): void {
    this.changeCaves((list) => list.filter((c) => c !== cave));
  }

  /**
   * Finds the nearest cave shape at a given world point (x, z).
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @returns The nearest TerrainCave object, or undefined if none is found.
   */
  caveAt(x: number, z: number): TerrainCave | undefined {
    const local = this.toLocal(vec3.fromValues(x, this.transform.modelMatrix[13], z));
    const px = local[0], pz = local[2];
    let best: TerrainCave | undefined, bestD = Infinity;
    const consider = (cave: TerrainCave, a: { x: number; z: number; r: number }, b: { x: number; z: number; r: number }) => {
      const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz;
      const t = len2 > 0 ? Math.min(Math.max(((px - a.x) * dx + (pz - a.z) * dz) / len2, 0), 1) : 0;
      const d = Math.hypot(px - a.x - dx * t, pz - a.z - dz * t);
      if (d <= a.r + (b.r - a.r) * t && d < bestD) { best = cave; bestD = d; }
    };
    for (const cave of this.caves) {
      for (const [i, j] of cave.edges) if (cave.nodes[i] && cave.nodes[j]) consider(cave, cave.nodes[i], cave.nodes[j]);
      for (const n of cave.nodes) consider(cave, n, n);
    }
    return best;
  }

  /**
   * Executes a function that modifies the cave list, ensuring history tracking is active.
   * @param change A function that takes the current list of caves and returns the modified list.
   */
  private changeCaves(change: (list: TerrainCave[]) => TerrainCave[]): void {
    const open = this.history.isOpen;
    if (!open) this.history.begin('holes');
    this.history.saveValue(TerrainBehaviour.CAVES, this);
    this.caves = change(this.caves);
    if (!open) this.history.end();
  }

  /**
   * Refreshes the state of all caves. This involves recalculating holes in chunks
   * that intersect caves, generating cave meshes, and updating physics colliders
   * for caves. This is optimized to skip work if the state hasn't changed.
   * @param force If true, forces a complete recalculation regardless of state checks.
   */
  refreshCaves(force = false): void {
    if (this.history.isOpen && !force) return;
    const scene = this.parent?.scene;
    // Most frames nothing changed: a sum over the caves and the chunks' versions tells.
    const seen = this.caveSignature(!!scene);
    if (!force && seen === this.caveSeen) return;
    const regions: CaveBox[] = [];
    const dirty: TerrainCave[] = [];
    for (const [cave, st] of [...this.caveStates]) {
      if (this.caves.includes(cave)) continue;
      regions.push(st.box);
      this.dropCaveEntity(st.entity);
      this.caveStates.delete(cave);
    }
    const size = this.settings.size;
    for (const cave of this.caves) {
      const box = CaveShape.bounds(cave);
      const shape = JSON.stringify(cave);
      // The ground over it: its chunks' versions first, the heights only when those moved.
      const versions = this.grid.all()
        .filter((c) => CaveShape.boxesMeet(box, [c.originX, 0, c.originZ, c.originX + size, 0, c.originZ + size]))
        .map((c) => `${c.cx},${c.cz}:${c.heightVersion}`).join(' ');
      const st = this.caveStates.get(cave);
      if (st && !force && st.shape === shape && st.versions === versions && (st.entity || !scene)) continue;
      const ground = CaveMesher.groundChecksum(this.grid, box);
      if (st && !force && st.shape === shape && st.ground === ground && (st.entity || !scene)) { st.versions = versions; continue; }
      regions.push(box);
      if (st) regions.push(st.box);
      dirty.push(cave);
      this.caveStates.set(cave, { entity: st?.entity ?? null, shape, versions, ground, box });
    }
    if (!regions.length) { this.caveSeen = this.caveSignature(!!scene); return; }
    // The holes first: the meshes fill what the holes leave around the walls.
    for (const c of this.grid.all()) {
      if (!regions.some((r) => CaveShape.boxesMeet(r, [c.originX, 0, c.originZ, c.originX + size, 0, c.originZ + size]))) continue;
      const mask = CaveMesher.holes(this.grid, c.cx, c.cz, this.caves);
      if (!TerrainBytes.same(mask, c.holes)) c.setHoles(mask);
    }
    this.applyCaveShapes();
    for (const cave of dirty) {
      const st = this.caveStates.get(cave)!;
      this.dropCaveEntity(st.entity);
      st.entity = scene ? this.makeCaveEntity(cave) : null;
      // The holes raised the chunks' versions: take them as they are now.
      st.versions = this.grid.all()
        .filter((c) => CaveShape.boxesMeet(st.box, [c.originX, 0, c.originZ, c.originX + size, 0, c.originZ + size]))
        .map((c) => `${c.cx},${c.cz}:${c.heightVersion}`).join(' ');
    }
    // Taken after the holes, which raise the chunks' versions.
    this.caveSeen = this.caveSignature(!!scene);
  }

  /**
   * Generates a unique signature based on the current state of caves, grid heights/holes, and scene presence.
   * @param inScene Whether the terrain is currently attached to a scene.
   * @returns A numerical signature hash.
   */
  private caveSignature(inScene: boolean): number {
    let h = this.caves.length * 7919 + (inScene ? 1 : 0) + this.caveStates.size * 31;
    const mix = (v: number) => { h = (h * 31 + v * 1000.003) % 2147483647; };
    for (const cave of this.caves) {
      mix(cave.nodes.length); mix(cave.edges.length); mix(cave.rough ?? 0); mix(cave.seed ?? 0);
      for (const n of cave.nodes) { mix(n.x); mix(n.y); mix(n.z); mix(n.r); }
      for (const [i, j] of cave.edges) { mix(i); mix(j); }
    }
    for (const c of this.grid.all()) { mix(c.cx); mix(c.cz); mix(c.heightVersion); mix(c.holeVersion); }
    return h;
  }

  /**
   * Updates the shader for all chunks to include the necessary cave shapes for rendering.
   * @param only Optional TerrainChunkData to apply shapes to (e.g., when only one chunk is being modified).
   */
  private applyCaveShapes(only?: TerrainChunkData): void {
    const size = this.settings.size;
    for (const c of only ? [only] : this.grid.all()) {
      const shader = this.rendererOf(c.cx, c.cz)?.shader;
      if (!(shader instanceof TerrainShader)) continue;
      const pad = 1;
      const shapes = CaveShape.pack(this.caves, [c.originX - pad, 0, c.originZ - pad, c.originX + size + pad, 0, c.originZ + size + pad]);
      shader.caveShapes = shapes.count ? shapes : null;
    }
  }

  /**
   * Creates the SceneEntity responsible for rendering and colliding with a cave mesh.
   * @param cave The TerrainCave defining the shape.
   * @returns The created SceneEntity, or null if mesh generation fails.
   */
  private makeCaveEntity(cave: TerrainCave): SceneEntity | null {
    const scene = this.parent?.scene;
    if (!scene) return null;
    const widest = Math.max(...cave.nodes.map((n) => n.r));
    const m = CaveMesher.create(this.grid, cave, Math.max(this.caveSpacing, widest / 24));
    if (!m.indices.length) return null;
    const e = new SceneEntity('Cave');
    e.transient = true;
    e.transform.setParent(this.transform);
    const count = m.positions.length / 3;
    const vertices = [], normals = [], uvs = [];
    for (let i = 0; i < count; i++) {
      vertices.push(vec3.fromValues(m.positions[i * 3], m.positions[i * 3 + 1], m.positions[i * 3 + 2]));
      normals.push(vec3.fromValues(m.normals[i * 3], m.normals[i * 3 + 1], m.normals[i * 3 + 2]));
      uvs.push([m.uvs[i * 2], m.uvs[i * 2 + 1]] as [number, number]);
    }
    const r = new MeshRendererBehaviour(this.gl);
    r.mesh = new Mesh();
    r.mesh.meshData = new MeshData(vertices, normals, uvs as any, Array.from(m.indices));
    const shader = new TerrainShader(this.gl, this.material, undefined, true);
    shader.baseY = this.transform.modelMatrix[13];
    r.shader = shader;
    r.castShadows = this.castShadows;
    e.addBehaviour(r);
    if (this.colliders && PhysicsWorld.main) {
      const col = new ColliderBehaviour({ type: 'trimesh', vertices: Array.from(m.positions), indices: Array.from(m.indices) });
      col.friction = this.friction;
      e.addBehaviour(col);
    }
    scene.addEntity(e);
    return e;
  }

  /**
   * Removes a cave entity from the scene if it exists.
   * @param e The SceneEntity representing the cave.
   */
  private dropCaveEntity(e: SceneEntity | null): void {
    if (!e) return;
    this.parent?.scene?.removeEntity(e);
    e.transform.setParent(null);
  }

  /**
   * Returns the caves as plain data suitable for serialization.
   * @returns An array of TerrainCave objects.
   */
  saveCaves(): TerrainCave[] {
    return TerrainBehaviour.cloneCaves(this.caves);
  }

  /**
   * Loads caves from serialized data, replacing the current list.
   * @param caves The array of TerrainCave objects to load, or undefined.
   */
  loadCaves(caves: TerrainCave[] | undefined): void {
    this.caves = TerrainBehaviour.cloneCaves(caves ?? []);
  }

  /**
   * Recalculates the physics colliders for all chunks whose heights have changed.
   * This is typically called after an editing operation finishes.
   * @param force If true, forces recalculation even if versions match.
   */
  refreshColliders(force = false): void {
    const world = PhysicsWorld.main;
    if (!this.colliders || !world || (this.history.isOpen && !force)) return;
    const n = this.settings.resolution, size = this.settings.size;
    for (const [key, e] of this.chunkEntities) {
      const [cx, cz] = key.split(',').map(Number);
      const c = this.grid.get(cx, cz);
      if (!c || (!force && this.colliderVersions.get(e) === c.heightVersion)) continue;
      const old = e.getBehaviour(ColliderBehaviour);
      if (old) e.removeBehaviour(old);
      let col: ColliderBehaviour;
      if (c.holes) {
        col = new ColliderBehaviour({ type: 'trimesh', ...ChunkMesh.collision(c) });
      } else {
        col = new ColliderBehaviour({ type: 'heightfield', rows: n, cols: n, heights: c.heights.slice(), size: [size, size] });
        col.offset = [size / 2, 0, size / 2];
      }
      col.friction = this.friction;
      e.addBehaviour(col);
      this.colliderVersions.set(e, c.heightVersion);
    }
  }

  /**
   * Creates a shader instance for a specific chunk, incorporating its data.
   * @param chunk The TerrainChunkData for the chunk.
   * @returns A new TerrainShader instance.
   */
  protected createShader(chunk: TerrainChunkData): Shader {
    return new TerrainShader(this.gl, this.material, chunk);
  }

  /**
   * Forces a re-compilation of shaders across all chunks, typically after material properties change.
   */
  recompile(): void {
    for (const e of this.chunkEntities.values()) e.getBehaviour(TerrainChunkRenderer)?.shader?.recompile();
  }

  /**
   * Adds a new chunk to the grid at the specified cell, initializing it with a given height.
   * @param cx The chunk X coordinate.
   * @param cz The chunk Z coordinate.
   * @param height The initial height value.
   * @returns The newly created TerrainChunkData object.
   */
  addChunk(cx: number, cz: number, height = 0): TerrainChunkData {
    const c = this.grid.add(cx, cz, height);
    this.sync();
    return c;
  }

  /**
   * Grows the terrain by adding a new chunk at a free cell, filling it based on a height function.
   * Blending is applied near the borders to ensure a smooth transition.
   * @param cx The chunk X coordinate to grow into.
   * @param cz The chunk Z coordinate to grow into.
   * @param height A function defining height based on local (x, z) coordinates.
   * @param blend The blending distance around the borders.
   * @returns The newly created TerrainChunkData object.
   * @throws Error if a chunk already exists at the target cell.
   */
  growChunk(cx: number, cz: number, height: (x: number, z: number) => number, blend = 32): TerrainChunkData {
    if (this.grid.get(cx, cz)) throw new Error(`there is a chunk at ${cx},${cz} already`);
    this.grid.add(cx, cz);
    const c = TerrainGrowth.fillChunk(this.grid, cx, cz, height, blend);
    const n = this.settings.resolution;
    TerrainBrush.touchAround(this.grid, { i0: cx * n, j0: cz * n, i1: (cx + 1) * n, j1: (cz + 1) * n });
    this.sync();
    return c;
  }

  /**
   * Removes a chunk from the grid at the specified cell.
   * @param cx The chunk X coordinate to remove.
   * @param cz The chunk Z coordinate to remove.
   */
  removeChunk(cx: number, cz: number): void {
    this.grid.remove(cx, cz);
    this.sync();
  }

  /**
   * Retrieves the renderer associated with a specific chunk, if it exists.
   * @param cx The chunk X coordinate.
   * @param cz The chunk Z coordinate.
   * @returns The TerrainChunkRenderer instance, or undefined.
   */
  rendererOf(cx: number, cz: number): TerrainChunkRenderer | undefined {
    return this.chunkEntities.get(TerrainGrid.key(cx, cz))?.getBehaviour(TerrainChunkRenderer);
  }

  /**
   * Forces a complete redraw of every chunk in the grid, typically after direct height modification.
   */
  refreshAll(): void {
    for (const e of this.chunkEntities.values()) e.getBehaviour(TerrainChunkRenderer)?.refresh(true);
  }

  // ---- World space ----

  /**
   * Transforms a world point into the terrain's local coordinate system.
   * @param point The world coordinates.
   * @param out The output vector for the local coordinates.
   * @returns The local coordinates vector.
   */
  toLocal(point: vec3, out = vec3.create()): vec3 {
    const inv = mat4.invert(mat4.create(), this.transform.modelMatrix);
    return vec3.transformMat4(out, point, inv ?? mat4.create());
  }

  /**
   * Calculates the world height of the ground at a given world (x, z) coordinate.
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @param throughHoles If true, returns the height even if the point is inside a hole.
   * @returns The world height, or undefined if the point is off the terrain or a hole (and throughHoles is false).
   */
  heightAt(x: number, z: number, throughHoles = false): number | undefined {
    const m = this.transform.modelMatrix;
    const local = this.toLocal(vec3.fromValues(x, m[13], z));
    if (!throughHoles && this.grid.holeAt(local[0], local[2])) return undefined;
    const h = this.grid.heightAt(local[0], local[2]);
    if (h === undefined) return undefined;
    return vec3.transformMat4(vec3.create(), vec3.fromValues(local[0], h, local[2]), m)[1];
  }

  /**
   * Calculates the world-space normal vector at a given world (x, z) coordinate.
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @param out The output vector for the normal.
   * @returns The world normal vector, or undefined if the point is off the terrain.
   */
  normalAt(x: number, z: number, out = vec3.create()): vec3 | undefined {
    const m = this.transform.modelMatrix;
    const local = this.toLocal(vec3.fromValues(x, m[13], z));
    const n = this.grid.normalAt(local[0], local[2], out);
    if (!n) return undefined;
    const normalMatrix = mat4.transpose(mat4.create(), mat4.invert(mat4.create(), m) ?? mat4.create());
    vec3.transformMat4(n, n, mat4.fromValues(
      normalMatrix[0], normalMatrix[1], normalMatrix[2], 0, normalMatrix[4], normalMatrix[5], normalMatrix[6], 0,
      normalMatrix[8], normalMatrix[9], normalMatrix[10], 0, 0, 0, 0, 1));
    return vec3.normalize(n, n);
  }

  /**
   * Performs a raycast from an origin point in a given direction.
   * @param origin The starting world point.
   * @param direction The direction vector of the ray.
   * @param maxDistance The maximum distance to check.
   * @param overHoles If true, the ray will pass through holes to find ground underneath.
   * @returns The world point where the ray first intersects the ground, or undefined if it misses.
   */
  raycast(origin: vec3, direction: vec3, maxDistance = 2000, overHoles = false): vec3 | undefined {
    const dir = vec3.normalize(vec3.create(), direction);
    const step = Math.max(this.settings.size / this.settings.resolution, 0.25);
    const p = vec3.create();
    const above = (t: number) => {
      vec3.scaleAndAdd(p, origin, dir, t);
      const h = this.heightAt(p[0], p[2], overHoles);
      return h === undefined ? undefined : p[1] - h;
    };
    let prevT = 0;
    let prev = above(0);
    for (let t = step; t <= maxDistance; t += step) {
      const d = above(t);
      if (d !== undefined && prev !== undefined && d <= 0 && prev > 0) {
        let lo = prevT, hi = t;
        for (let k = 0; k < 20; k++) {
          const mid = (lo + hi) / 2;
          const dm = above(mid);
          if (dm !== undefined && dm > 0) lo = mid; else hi = mid;
        }
        return vec3.scaleAndAdd(vec3.create(), origin, dir, hi);
      }
      if (d !== undefined) { prev = d; prevT = t; } else if (prev !== undefined && prev <= 0) prev = undefined;
    }
    return undefined;
  }

  // ---- Editing (world space) ----

  /**
   * Checks if a hole exists directly under a given world (x, z) coordinate.
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @returns True if a hole is present, false otherwise.
   */
  holeAt(x: number, z: number): boolean {
    const local = this.toLocal(vec3.fromValues(x, this.transform.modelMatrix[13], z));
    return this.grid.holeAt(local[0], local[2]);
  }

  /**
   * Begins a brush stroke, saving the current state for undo/redo operations.
   * @param kind The type of stroke being initiated (e.g., 'heights', 'splat', 'holes').
   */
  beginStroke(kind: StrokeKind): void {
    this.history.begin(kind);
  }

  /**
   * Ends the current brush stroke, finalizing the changes for history tracking.
   */
  endStroke(): void {
    this.history.end();
  }

  /**
   * Gives up the current stroke: the ground goes back to how it was when it began.
   */
  cancelStroke(): void {
    this.history.cancel(this.grid, this);
  }

  /**
   * The open stroke also keeps the relief, for one that generates the ground
   * anew. Give `relief` another object after this; do not change the one it has.
   */
  keepRelief(): void {
    this.history.saveValue(TerrainBehaviour.RELIEF, this);
  }

  /**
   * Applies one step of a sculpting operation at a world point.
   * @param tool The sculpting tool being used.
   * @param point The world coordinates of the operation.
   * @param brush The brush settings (radius, etc.).
   * @param dt Delta time.
   * @param target Optional target height to sculpt towards.
   * @returns True if any change was made to the terrain.
   */
  sculptAt(tool: SculptTool, point: vec3, brush: BrushSettings, dt: number, target?: number): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    this.history.saveAround(this.grid, local[0], local[2], b.radius);
    const t = target === undefined ? 0 : this.toLocal(vec3.fromValues(point[0], target, point[2]))[1];
    return !!TerrainBrush.sculpt(this.grid, tool, local[0], local[2], b, dt, t);
  }

  /**
   * Cuts holes around a world point or fills existing holes.
   * @param point The world coordinates of the operation center.
   * @param radius The world radius of the hole cutting/filling operation.
   * @param fill If true, fills the holes instead of cutting them.
   * @returns True if any holes were modified.
   */
  holesAt(point: vec3, radius: number, fill = false): boolean {
    const local = this.toLocal(point);
    const r = radius / (this.transform.worldScale?.[0] || 1);
    const step = () => {
      this.history.saveAround(this.grid, local[0], local[2], r);
      return TerrainBrush.cutHoles(this.grid, local[0], local[2], r, !fill).length > 0;
    };
    if (this.history.isOpen) return step();
    this.history.begin('holes');
    const done = step();
    this.history.end();
    return done;
  }

  /**
   * Clears all painted holes across the entire terrain grid, reverting them to the base terrain state.
   * This is treated as a single undo step.
   */
  clearHoles(): void {
    this.history.begin('holes');
    for (const c of this.grid.all()) if (c.holes) { this.history.save(c); c.setHoles(null); }
    this.history.end();
  }

  /**
   * Applies one step of painting a specific terrain layer at a world point.
   * @param layer The index of the terrain layer to paint.
   * @param point The world coordinates of the operation.
   * @param brush The brush settings.
   * @param dt Delta time.
   * @param erase If true, erases the paint instead of applying it.
   * @returns True if any paint was applied or erased.
   */
  paintAt(layer: number, point: vec3, brush: BrushSettings, dt: number, erase = false): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    this.history.saveAround(this.grid, local[0], local[2], b.radius);
    return TerrainBrush.paint(this.grid, layer, local[0], local[2], b, dt, erase).length > 0;
  }

  /**
   * Applies one step of painting plants at a world point.
   * @param channel The plant channel ('trees' or 'grass').
   * @param point The world coordinates of the operation.
   * @param brush The brush settings.
   * @param dt Delta time.
   * @param mode The painting mode (add, erase, restore).
   * @param kind What to draw: the mark of one entry or kind (PaintedKinds), or 0 for any.
   * @returns True if any plant data was modified.
   */
  paintPlantsAt(channel: PlantChannel, point: vec3, brush: BrushSettings, dt: number, mode: PlantPaintMode, kind = 0): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    const step = () => {
      this.history.saveAround(this.grid, local[0], local[2], b.radius);
      return TerrainBrush.paintPlants(this.grid, PlantChannels.index(channel), local[0], local[2], b, dt, mode, kind).length > 0;
    };
    if (this.history.isOpen) return step();
    this.history.begin('plants');
    const done = step();
    this.history.end();
    return done;
  }

  /**
   * Clears the painted plants for a specific channel or all channels, reverting to the layer rules.
   * @param channel Optional. If provided, only that channel is cleared. If null, all channels are cleared.
   */
  clearPlants(channel?: PlantChannel): void {
    this.history.begin('plants');
    for (const c of this.grid.all()) {
      if (!c.plants) continue;
      this.history.save(c);
      if (!channel) { c.setPlants(null); c.setPlantKinds(null); continue; }
      const mask = c.plants.slice(), k = PlantChannels.index(channel);
      for (let i = k; i < mask.length; i += PLANT_CHANNELS) mask[i] = PLANTS_NEUTRAL;
      c.setPlants(mask);
      const kinds = c.plantKinds?.slice();
      if (!kinds) continue;
      for (let i = k; i < kinds.length; i += PLANT_CHANNELS) kinds[i] = 0;
      c.setPlantKinds(kinds);
    }
    this.history.end();
  }

  /**
   * Checks if any chunk in the grid has painted plants for a specific channel or any channel.
   * @param channel Optional. The channel to check.
   * @returns True if any plant data is present.
   */
  hasPaintedPlants(channel?: PlantChannel): boolean {
    const k = channel ? PlantChannels.index(channel) : -1;
    return this.grid.all().some((c) => {
      if (!c.plants) return false;
      if (k < 0) return true;
      for (let i = k; i < c.plants.length; i += PLANT_CHANNELS) if (c.plants[i] !== PLANTS_NEUTRAL) return true;
      return false;
    });
  }

  /**
   * Applies one step of the terrace brush, creating flat steps at a specified interval.
   * @param point The world coordinates of the operation.
   * @param brush The brush settings.
   * @param dt Delta time.
   * @param step The world distance between steps.
   * @returns True if any terrain modification occurred.
   */
  terraceAt(point: vec3, brush: BrushSettings, dt: number, step: number): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    this.history.saveAround(this.grid, local[0], local[2], b.radius);
    return !!TerrainShaping.terrace(this.grid, local[0], local[2], b, dt, step / (this.transform.worldScale?.[1] || 1));
  }

  /**
   * Applies one step of erosion simulation at a world point.
   * @param point The world coordinates of the operation.
   * @param brush The brush settings.
   * @param dt Delta time.
   * @param random A function providing a random number (0 to 1) for seeding.
   * @returns True if erosion occurred.
   */
  erodeAt(point: vec3, brush: BrushSettings, dt: number, random: () => number = Math.random): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    // Drops run up to 1.5 radii out: the chunks there are saved too.
    this.history.saveAround(this.grid, local[0], local[2], b.radius * 1.6);
    const drops = Math.min(EROSION.maxDrops, Math.round(EROSION.rate * dt * (brush.radius / 14) ** 2));
    return !!HydraulicErosion.erode(this.grid, local[0], local[2], b, drops, random);
  }

  /**
   * Applies a stamp shape (e.g., a circle or square) at a world point.
   * @param shape The StampShape defining the shape.
   * @param point The world coordinates of the stamp center.
   * @param radius The world radius of the stamp.
   * @param height The height change applied (positive to raise, negative to dig).
   * @returns True if the stamp modified the terrain.
   */
  stampAt(shape: StampShape, point: vec3, radius: number, height: number): boolean {
    const local = this.toLocal(point);
    const r = radius / (this.transform.worldScale?.[0] || 1);
    return this.oneStep(() => {
      this.history.saveAround(this.grid, local[0], local[2], r);
      return !!TerrainShaping.stamp(this.grid, shape, local[0], local[2], r, height / (this.transform.worldScale?.[1] || 1));
    });
  }

  /**
   * Applies a ramp (a gentle slope) between two world points.
   * @param from The starting world point.
   * @param to The ending world point.
   * @param width The world width of the ramp on either side of the line.
   * @param hardness How softly the edges blend.
   * @returns True if the ramp modified the terrain.
   */
  rampAt(from: vec3, to: vec3, width: number, hardness: number): boolean {
    const a = this.toLocal(from), b = this.toLocal(to);
    const w = width / (this.transform.worldScale?.[0] || 1);
    const size = this.settings.size, pad = w + size / this.settings.resolution;
    return this.oneStep(() => {
      for (const c of this.grid.all()) {
        if (Math.max(a[0], b[0]) + pad < c.originX || Math.min(a[0], b[0]) - pad > c.originX + size) continue;
        if (Math.max(a[2], b[2]) + pad < c.originZ || Math.min(a[2], b[2]) - pad > c.originZ + size) continue;
        this.history.save(c);
      }
      return !!TerrainShaping.ramp(this.grid, { x: a[0], z: a[2], h: a[1] }, { x: b[0], z: b[2], h: b[1] }, w, hardness);
    });
  }

  /**
   * Executes a given editing function as its own atomic undo step.
   * @param edit The function containing the terrain modification logic.
   * @returns True if the edit was successful.
   */
  private oneStep(edit: () => boolean): boolean {
    if (this.history.isOpen) return edit();
    this.history.begin('heights');
    const done = edit();
    this.history.end();
    return done;
  }

  /**
   * Undoes the last modification to the terrain grid.
   * @returns True if an undo operation was performed.
   */
  undo(): boolean { return this.history.undo(this.grid, this); }
  /**
   * Redoes the last undone modification to the terrain grid.
   * @returns True if a redo operation was performed.
   */
  redo(): boolean { return this.history.redo(this.grid, this); }

  /**
   * Calculates the combined weight of all terrain layers at a specific terrain-space point.
   * This includes the base rule weights and any paint applied over them.
   * @param x The terrain-space X coordinate.
   * @param z The terrain-space Z coordinate.
   * @param out An array to store the resulting layer weights (must be of size MAX_TERRAIN_LAYERS).
   * @returns The resulting layer weights array.
   */
  layerWeightsAt(x: number, z: number, out: Float32Array = new Float32Array(MAX_TERRAIN_LAYERS)): Float32Array {
    out.fill(0);
    const [cx, cz] = this.grid.cellAt(x, z);
    const c = this.grid.get(cx, cz);
    if (!c || c.holeAtLocal(x - c.originX, z - c.originZ)) return out;
    const h = c.heightAtLocal(x - c.originX, z - c.originZ);
    const nrm = this.grid.normalAt(x, z, this.scratchNormal) ?? vec3.set(this.scratchNormal, 0, 1, 0);
    const slope = Math.acos(Math.min(Math.max(nrm[1], 0), 1)) * 180 / Math.PI;
    const m = this.transform.modelMatrix;
    const world = vec3.transformMat4(this.scratchWorld, vec3.set(this.scratchWorld, x, h, z), m);
    const biomes = this.biomeWeightsAt(x, z, this.scratchBiomes);
    TerrainLayers.autoWeights(this.material.layers, world[1] - m[13], slope, RuleNoise.at(world[0], world[1], world[2]), this.scratchWeights, biomes ?? undefined, biomes ? this.material.biomeLayers : undefined);
    // The nearest splat texel: the painting covers the rules by how much it sums to.
    const s = this.settings.splatResolution;
    const u = Math.min(Math.max(Math.round(((x - c.originX) / c.size) * (s - 1)), 0), s - 1);
    const v = Math.min(Math.max(Math.round(((z - c.originZ) / c.size) * (s - 1)), 0), s - 1);
    const k = (v * s + u) * 4;
    let painted = 0;
    for (let l = 0; l < MAX_TERRAIN_LAYERS; l++) painted += c.splat[l >> 2][k + (l & 3)] / 255;
    const rules = Math.max(0, 1 - painted);
    for (let l = 0; l < MAX_TERRAIN_LAYERS; l++) out[l] = c.splat[l >> 2][k + (l & 3)] / 255 + rules * this.scratchWeights[l];
    return out;
  }

  private readonly scratchNormal = vec3.create();
  private readonly scratchWorld = vec3.create();
  private readonly scratchWeights = new Float32Array(MAX_TERRAIN_LAYERS);

  /**
   * Applies the terrain generation rules (auto-weights) into the splat map,
   * effectively "baking" the procedural generation onto the paint layer.
   * This is treated as a single undo step.
   */
  bakeRules(): void {
    const m = this.transform.modelMatrix;
    const layers = this.material.layers;
    const nrm = vec3.create(), world = vec3.create();
    this.history.begin('splat');
    for (const c of this.grid.all()) this.history.save(c);
    TerrainBrush.fillSplat(this.grid, (x, z, out) => {
      const h = this.grid.heightAt(x, z) ?? 0;
      this.grid.normalAt(x, z, nrm);
      const slope = Math.acos(Math.min(Math.max(nrm[1], 0), 1)) * 180 / Math.PI;
      vec3.transformMat4(world, vec3.fromValues(x, h, z), m);
      return TerrainLayers.autoWeights(layers, world[1] - m[13], slope, RuleNoise.at(world[0], world[1], world[2]), out);
    });
    this.history.end();
  }

  /**
   * Clears all painted splat data, reverting the terrain to be governed solely by the procedural rules.
   * This is treated as a single undo step.
   */
  clearPainting(): void {
    this.history.begin('splat');
    for (const c of this.grid.all()) this.history.save(c);
    TerrainBrush.clearSplat(this.grid);
    this.history.end();
  }

  /**
   * Updates the material's brush indicator to show where the user is currently painting.
   * @param point The world point of the brush, or null to hide it.
   * @param radius The radius of the brush to display.
   */
  showBrush(point: vec3 | null, radius = 0): void {
    this.material.brush = point ? [point[0], point[2], radius, 1] : [0, 0, 0, 0];
  }

  // ---- Chunk entities ----

  /**
   * Synchronizes the terrain entities with the current grid state.
   * Creates new chunk entities for existing grid cells and removes entities for removed cells.
   * If pending data exists, it loads it into the grid first.
   */
  sync(): void {
    const scene = this.parent?.scene;
    if (!scene) return;
    if (this.pending) {
      const saved = this.pending;
      this.pending = null;
      this.loadChunks(saved);
    }
    const n = this.settings.size;
    for (const c of this.grid.all()) {
      const key = TerrainGrid.key(c.cx, c.cz);
      if (this.chunkEntities.has(key)) continue;
      const e = new SceneEntity(`Terrain ${key}`);
      e.transient = true;
      e.transform.setParent(this.transform);
      e.transform.setLocalPosition(c.cx * n, 0, c.cz * n);
      const r = new TerrainChunkRenderer(this.gl, this.grid, c);
      r.shader = this.createShader(c);
      r.castShadows = this.castShadows;
      this.applyLod(r);
      e.addBehaviour(r);
      scene.addEntity(e);
      this.chunkEntities.set(key, e);
      if (this.caves.length) this.applyCaveShapes(c);
    }
    // Every chunk has its entity now: with as many entities, none is left over.
    if (this.chunkEntities.size === this.grid.count) return;
    for (const [key, e] of [...this.chunkEntities]) {
      const [cx, cz] = key.split(',').map(Number);
      if (this.grid.get(cx, cz)) continue;
      scene.removeEntity(e);
      e.transform.setParent(null);
      this.chunkEntities.delete(key);
      this.colliderVersions.delete(e);
    }
  }

  /**
   * Applies quality settings (like LOD bias, triplanar mapping and parallax) to this terrain.
   * @param q The TerrainQuality preset object.
   */
  applyTerrainQuality(q: TerrainQuality): void {
    this.lodBias = q.lodBias;
    this.applyLod();
    // The chunks' shaders see the new settings and compile the variant once.
    this.material.triplanar = q.triplanar;
    this.material.parallax = q.parallax;
  }

  /**
   * Applies the calculated LOD distances based on the current bias to all chunk renderers.
   * @param only Optional. If provided, only applies to this specific renderer.
   */
  applyLod(only?: TerrainChunkRenderer): void {
    const d = this.lodDistances.map((k) => k * this.settings.size * this.lodBias);
    const set = (r: TerrainChunkRenderer) => { r.lodDistances = d; };
    if (only) set(only);
    else for (const e of this.chunkEntities.values()) { const r = e.getBehaviour(TerrainChunkRenderer); if (r) set(r); }
  }

  /**
   * Cleans up all associated entities and state when the terrain behaviour is destroyed.
   */
  override destroy(): void {
    this.dropChunkEntities();
    for (const st of this.caveStates.values()) this.dropCaveEntity(st.entity);
    this.caveStates.clear();
    super.destroy();
  }

  // ---- Saving ----

  /**
   * Serializes the current grid state into an array of saved chunk data.
   * @returns An array of SavedTerrainChunk objects.
   */
  saveChunks(): SavedTerrainChunk[] {
    const range = this.grid.fitHeightRange();
    return this.grid.all().map((c) => ({
      cx: c.cx,
      cz: c.cz,
      heights: TerrainBytes.toBase64(new Uint8Array(TerrainHeights.encode(c.heights, range).buffer)),
      // Unpainted chunks (most) keep no splat.
      splat: c.splat[0].some((v) => v) || c.splat[1].some((v) => v) ? [TerrainMasks.toText(c.splat[0]), TerrainMasks.toText(c.splat[1])] : undefined,
      holes: c.holes?.some((v) => v === 1) ? TerrainBytes.toBase64(TerrainBytes.packHoles(c.holes)) : undefined,
      plants: c.plants ? TerrainMasks.toText(c.plants) : undefined,
      plantKinds: c.plantKinds ? TerrainMasks.toText(c.plantKinds) : undefined,
      biome: c.biome >= 0 ? c.biome : undefined,
    }));
  }

  /** Takes the chunks' entities out of the scene; `sync` makes them again. */
  private dropChunkEntities(): void {
    const scene = this.parent?.scene;
    for (const e of this.chunkEntities.values()) {
      scene?.removeEntity(e);
      e.transform.setParent(null);
    }
    this.chunkEntities.clear();
    this.colliderVersions.clear();
  }

  /**
   * Stands on another grid, with the chunks it has. The grid it had is left as it is, so it can be set back.
   * @param grid The grid to stand on from now on.
   */
  replaceGrid(grid: TerrainGrid): void {
    this.dropChunkEntities();
    this.pending = null;
    this.grid = grid;
    this.sync();
  }

  /**
   * Goes on from a terrain that this one was made anew from (deleted, and
   * brought back by an editor's undo): its ground and its history, so the
   * strokes made on it can still be undone.
   * @param from The terrain that is no longer in a scene.
   */
  takeOver(from: TerrainBehaviour): void {
    this.history = from.history;
    this.replaceGrid(from.grid);
  }

  /**
   * Replaces the current grid chunks with data loaded from the provided saved array.
   * This prepares the grid for rendering on the next sync cycle.
   * @param saved The array of SavedTerrainChunk objects.
   */
  loadChunks(saved: SavedTerrainChunk[]): void {
    this.dropChunkEntities();
    for (const c of this.grid.all()) this.grid.remove(c.cx, c.cz);
    for (const s of saved) {
      const c = this.grid.add(s.cx, s.cz);
      const bytes = TerrainBytes.fromBase64(s.heights);
      TerrainHeights.decode(new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2), this.settings.heightRange, c.heights);
      if (s.splat) {
        c.splat[0].set(TerrainMasks.fromText(s.splat[0]).subarray(0, c.splat[0].length));
        c.splat[1].set(TerrainMasks.fromText(s.splat[1]).subarray(0, c.splat[1].length));
      }
      if (typeof s.biome === 'number' && s.biome >= 0) c.biome = s.biome;
      if (s.holes) c.setHoles(TerrainBytes.unpackHoles(TerrainBytes.fromBase64(s.holes), this.settings.resolution ** 2));
      if (s.plants) {
        const mask = TerrainMasks.fromText(s.plants);
        const texels = this.settings.splatResolution ** 2;
        if (mask.length === texels * PLANT_CHANNELS) c.setPlants(mask);
        else if (mask.length === texels * OLD_PLANT_CHANNELS) {
          // Saved before stones and rocks: trees and grass, the new channels as the layers say.
          const wide = new Uint8Array(texels * PLANT_CHANNELS).fill(PLANTS_NEUTRAL);
          for (let i = 0; i < texels; i++) for (let k = 0; k < OLD_PLANT_CHANNELS; k++) wide[i * PLANT_CHANNELS + k] = mask[i * OLD_PLANT_CHANNELS + k];
          c.setPlants(wide);
        }
      }
      if (s.plantKinds) {
        const kinds = TerrainMasks.fromText(s.plantKinds);
        if (kinds.length === this.settings.splatResolution ** 2 * PLANT_CHANNELS) c.setPlantKinds(kinds);
      }
      c.heightVersion++;
      c.splatVersion++;
    }
  }

  /**
   * Serializes the entire terrain state into a JSON structure.
   * @returns A JsonSerializedData object containing settings, chunks, caves, and relief.
   */
  override toJsonObject(): JsonSerializedData {
    // First: it may widen the height range in the settings.
    const chunks = this.saveChunks();
    return {
      ...this.serializeAutomatically(),
      settings: { ...this.settings },
      material: this.material.toJsonObject(),
      chunks,
      caves: this.caves.length ? this.saveCaves() : undefined,
      relief: this.relief ? { ...this.relief, ...(this.relief.biomes ? { biomes: Biomes.clone(this.relief.biomes) } : {}) } : undefined,
    };
  }

  /**
   * Loads the terrain state from a JSON structure, overwriting current data.
   * @param jsonObject The serialized terrain data.
   */
  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { settings, material, chunks, caves, relief, ...rest } = jsonObject as any;
    if (caves) this.loadCaves(caves);
    this.relief = relief && typeof relief === 'object' ? { ...relief } : null;
    if (this.relief && 'biomes' in this.relief) {
      const biomes = Biomes.read(this.relief.biomes);
      if (biomes) this.relief.biomes = biomes; else delete this.relief.biomes;
    }
    this.deserializeAutomatically(rest);
    if (settings) this.grid = new TerrainGrid({ ...DEFAULT_TERRAIN_SETTINGS, ...settings });
    if (material) void this.material.fromJson(material);
    if (chunks) this.pending = chunks;
  }

  /**
   * Creates a deep clone of an array of TerrainCave objects, ensuring independence for history tracking.
   * @param caves The array of caves to clone.
   * @returns A new array containing cloned cave objects.
   */
  private static cloneCaves(caves: TerrainCave[]): TerrainCave[] {
    return caves.map((c) => ({
      nodes: c.nodes.map((n) => ({ x: n.x, y: n.y, z: n.z, r: n.r, ...(n.kind ? { kind: n.kind } : {}) })),
      edges: c.edges.map(([a, b]) => [a, b] as [number, number]),
      ...(c.rough !== undefined ? { rough: c.rough } : {}),
      ...(c.seed !== undefined ? { seed: c.seed } : {}),
    }));
  }
}

