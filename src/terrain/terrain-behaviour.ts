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
import { decodeHeights, DEFAULT_TERRAIN_SETTINGS, encodeHeights, MAX_TERRAIN_LAYERS, OLD_PLANT_CHANNELS, PLANT_CHANNELS, PLANTS_NEUTRAL, PlantChannel, plantChannelIndex, TerrainChunkData, TerrainGrid, TerrainSettings } from './terrain-data';
import { BrushSettings, clearSplat, cutHoles, fillSplat, HistoryValue, paint, paintPlants, PlantPaintMode, sculpt, SculptTool, StrokeKind, TerrainHistory, touchAround } from './terrain-brush';
import { ReliefFieldOptions, reliefField } from './terrain-noise';
import { BIOME_MAP_SIZE, cloneBiomeOptions, MAX_BIOMES, packBiomeLayers, readBiomeOptions } from './terrain-biomes';
import { gridArea } from './terrain-heightmap';
import { boxesMeetXZ, CaveBox, caveBounds, caveHoles, caveMesh, caveShapes, groundChecksum, pitCave, TerrainCave } from './terrain-cave';
import { MeshRendererBehaviour } from '../behaviours/renderer/mesh-renderer-behaviour';
import { Mesh, MeshData } from '../core/mesh';
import { chunkCollisionMesh } from './terrain-mesh';
import { TerrainChunkRenderer } from './terrain-chunk-renderer';
import { erode, EROSION } from './terrain-erosion';
import { fillChunk } from './terrain-grow';
import { ramp, stamp, StampShape, terrace } from './terrain-shapes';
import { ruleNoise, terrainAutoWeights } from './terrain-rules';
import { TerrainMaterial } from './terrain-material';
import { TerrainShader } from './terrain-shader';
import { TerrainQuality } from '../core/render/engine-quality';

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
  /** The chunk's own biome (TerrainChunkData.biome); absent for none. */
  biome?: number;
}

export class TerrainBehaviour extends EntityBehaviour {
  protected override _className = 'TerrainBehaviour';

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
  public readonly history = new TerrainHistory();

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
  private readonly cavesValue: HistoryValue<TerrainCave[]> = {
    get: () => cloneCaves(this.caves),
    set: (v) => { this.caves = v; },
  };
  private pending: SavedTerrainChunk[] | null = null;
  /** What refreshBiomes last saw, to skip it while nothing changes. */
  private biomeSeen = '';
  private biomeRelief: ReliefFieldOptions | null | undefined = undefined;
  private biomeStamp = 0;

  constructor(public gl: WebGL2RenderingContext, settings: TerrainSettings = { ...DEFAULT_TERRAIN_SETTINGS }) {
    super();
    this.grid = new TerrainGrid(settings);
    this.material = new TerrainMaterial();
    this._serializationIgnoreKeys.push('gl', 'grid', 'material', 'chunkEntities', 'pending', 'history', 'colliderVersions', 'caves', 'caveStates', 'cavesValue', 'scratchNormal', 'scratchWorld', 'scratchWeights', 'relief', 'biomeSeen', 'biomeRelief', 'biomeStamp', 'scratchBiomes');
  }

  get settings(): TerrainSettings {
    return this.grid.settings;
  }

  override initialize(): boolean {
    // A new terrain (not loaded) starts with one flat chunk.
    if (!this.pending && this.grid.count === 0) this.grid.add(0, 0);
    const ok = super.initialize();
    this.sync();
    return ok;
  }

  override update(elapsed: number): void {
    super.update(elapsed);
    this.sync();
    this.refreshBiomes();
    this.refreshCaves();
    this.refreshColliders();
  }

  // ---- Biomes ----

  /** Call after changing `relief.biomes` in place (a new `relief` object is seen by itself). */
  biomesChanged(): void {
    this.biomeStamp++;
  }

  /**
   * Makes the chunks' biome maps again from `relief.biomes` and the chunks'
   * own biomes, and the layers' biome masks, when any of them changed.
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
    this.material.biomeLayers = packBiomeLayers(options, this.material.layers.length, this.material.biomeLayers);
    const weights = options ? reliefField(this.relief!, gridArea(this.grid), null, this.grid.biomeOverrides()).biomes : null;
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

  /** Whether the terrain has biomes. */
  get hasBiomes(): boolean {
    return !!this.relief?.biomes?.biomes.length;
  }

  /** Gives a chunk a biome of its own (-1 for what the base gives); its neighbours blend into it. */
  setChunkBiome(cx: number, cz: number, biome: number): void {
    const c = this.grid.get(cx, cz);
    if (!c) return;
    c.biome = biome >= 0 && biome < MAX_BIOMES ? Math.floor(biome) : -1;
  }

  /**
   * The biomes' weights at a terrain-space point (MAX_BIOMES, summing to 1),
   * read from the chunk's map as the shader does; null off the terrain or
   * without biomes.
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

  /** How thick trees or grass grow at a point by its biomes (0 to 1; 1 without biomes). Stones go by the grass, rocks by the trees. */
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

  /** Adds a cave (one undo step, or within the stroke already open). */
  addCave(cave: TerrainCave): void {
    this.changeCaves((list) => [...list, cave]);
  }

  /**
   * Digs a pit at a world point: a shaft `radius` wide (world) down to a
   * bowl `depth` m below the ground there, open on every side of a slope.
   * One undo step (or within the stroke already open). Returns the cave.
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
    const cave: TerrainCave = { ...pitCave(local[0], local[2], r, d, ground, top), rough, seed };
    this.addCave(cave);
    return cave;
  }

  /**
   * Digs a tunnel between two world points, each at its own height (like a
   * ramp): `radius` wide (world), its floor flat, starting a radius behind
   * `from` (away from `to`) so its mouth opens cleanly. Into a slope it is a
   * tunnel; on flat ground, a trench until the ground rises over it. `rough`
   * (0 to 1) bumps its walls below the ground. One undo step (or within the
   * stroke already open). Returns the cave.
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
   * Carries a cave on from one of its nodes to a world point: a new node
   * there, `radius` wide (world), and a tunnel to it, for bends and branches.
   * One undo step (or within the stroke already open). Returns the new cave
   * that replaces it in `caves`.
   */
  extendCave(cave: TerrainCave, node: number, to: vec3, radius: number): TerrainCave {
    const b = this.toLocal(to);
    const r = Math.max(radius / (this.transform.worldScale?.[0] || 1), 0.5);
    const next = cloneCaves([cave])[0];
    next.nodes.push({ x: b[0], y: b[1], z: b[2], r });
    next.edges.push([node, next.nodes.length - 1]);
    this.changeCaves((list) => list.map((c) => (c === cave ? next : c)));
    return next;
  }

  /**
   * The cave node under world (x, z), within its radius seen from above, the
   * nearest if several (ends of tunnels first): where a tunnel can be
   * carried on. Its world position too.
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
   * Puts a cave in place of others (none for a new one): an edited cave, or
   * caves joined into one. One undo step (or within the stroke already open).
   */
  applyCave(next: TerrainCave, replaces: TerrainCave[] = []): void {
    this.changeCaves((list) => {
      const out = list.filter((c) => !replaces.includes(c));
      const at = list.findIndex((c) => replaces.includes(c));
      out.splice(at < 0 ? out.length : Math.min(at, out.length), 0, next);
      return out;
    });
  }

  /** Removes a cave (one undo step, or within the stroke already open). */
  removeCave(cave: TerrainCave): void {
    this.changeCaves((list) => list.filter((c) => c !== cave));
  }

  /**
   * The cave under world (x, z) (its shapes seen from above, within their
   * radius), the nearest if several; undefined if none.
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

  private changeCaves(change: (list: TerrainCave[]) => TerrainCave[]): void {
    const open = this.history.isOpen;
    if (!open) this.history.begin('holes');
    this.history.saveValue(this.cavesValue);
    this.caves = change(this.caves);
    if (!open) this.history.end();
  }

  /**
   * Makes again what changed since the last time: the holes and the mesh of
   * each cave that is new, changed or has new ground over it, and the holes
   * where a cave was removed. Not during a stroke (once it ends). Called
   * every update; cheap when nothing changed.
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
      const box = caveBounds(cave);
      const shape = JSON.stringify(cave);
      // The ground over it: its chunks' versions first, the heights only when those moved.
      const versions = this.grid.all()
        .filter((c) => boxesMeetXZ(box, [c.originX, 0, c.originZ, c.originX + size, 0, c.originZ + size]))
        .map((c) => `${c.cx},${c.cz}:${c.heightVersion}`).join(' ');
      const st = this.caveStates.get(cave);
      if (st && !force && st.shape === shape && st.versions === versions && (st.entity || !scene)) continue;
      const ground = groundChecksum(this.grid, box);
      if (st && !force && st.shape === shape && st.ground === ground && (st.entity || !scene)) { st.versions = versions; continue; }
      regions.push(box);
      if (st) regions.push(st.box);
      dirty.push(cave);
      this.caveStates.set(cave, { entity: st?.entity ?? null, shape, versions, ground, box });
    }
    if (!regions.length) { this.caveSeen = this.caveSignature(!!scene); return; }
    // The holes first: the meshes fill what the holes leave around the walls.
    for (const c of this.grid.all()) {
      if (!regions.some((r) => boxesMeetXZ(r, [c.originX, 0, c.originZ, c.originX + size, 0, c.originZ + size]))) continue;
      const mask = caveHoles(this.grid, c.cx, c.cz, this.caves);
      if (!sameMask(mask, c.holes)) c.setHoles(mask);
    }
    this.applyCaveShapes();
    for (const cave of dirty) {
      const st = this.caveStates.get(cave)!;
      this.dropCaveEntity(st.entity);
      st.entity = scene ? this.makeCaveEntity(cave) : null;
      // The holes raised the chunks' versions: take them as they are now.
      st.versions = this.grid.all()
        .filter((c) => boxesMeetXZ(st.box, [c.originX, 0, c.originZ, c.originX + size, 0, c.originZ + size]))
        .map((c) => `${c.cx},${c.cz}:${c.heightVersion}`).join(' ');
    }
    // Taken after the holes, which raise the chunks' versions.
    this.caveSeen = this.caveSignature(!!scene);
  }

  /**
   * A number that changes when the caves (in place or replaced), the chunks'
   * heights or holes, or the scene change. Allocates nothing.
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
   * Gives each chunk's shader the caves near it (in terrain space; the shader
   * takes its pixels there), to cut the edges of their holes.
   */
  private applyCaveShapes(only?: TerrainChunkData): void {
    const size = this.settings.size;
    for (const c of only ? [only] : this.grid.all()) {
      const shader = this.rendererOf(c.cx, c.cz)?.shader;
      if (!(shader instanceof TerrainShader)) continue;
      const pad = 1;
      const shapes = caveShapes(this.caves, [c.originX - pad, 0, c.originZ - pad, c.originX + size + pad, 0, c.originZ + size + pad]);
      shader.caveShapes = shapes.count ? shapes : null;
    }
  }

  /** The entity drawing a cave (and colliding with it), made from its mesh. */
  private makeCaveEntity(cave: TerrainCave): SceneEntity | null {
    const scene = this.parent?.scene;
    if (!scene) return null;
    const widest = Math.max(...cave.nodes.map((n) => n.r));
    const m = caveMesh(this.grid, cave, Math.max(this.caveSpacing, widest / 24));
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

  private dropCaveEntity(e: SceneEntity | null): void {
    if (!e) return;
    this.parent?.scene?.removeEntity(e);
    e.transform.setParent(null);
  }

  /** The caves as saved data (plain numbers). */
  saveCaves(): TerrainCave[] {
    return cloneCaves(this.caves);
  }

  /** Replaces the caves (not undone); the terrain follows on its next update. */
  loadCaves(caves: TerrainCave[] | undefined): void {
    this.caves = cloneCaves(caves ?? []);
  }

  /**
   * Makes each chunk's collider again if its heights changed (not during a
   * stroke: once it ends). Called every update; call it yourself after
   * changing heights when the terrain is not updated.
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
        col = new ColliderBehaviour({ type: 'trimesh', ...chunkCollisionMesh(c) });
      } else {
        col = new ColliderBehaviour({ type: 'heightfield', rows: n, cols: n, heights: c.heights.slice(), size: [size, size] });
        col.offset = [size / 2, 0, size / 2];
      }
      col.friction = this.friction;
      e.addBehaviour(col);
      this.colliderVersions.set(e, c.heightVersion);
    }
  }

  /** Makes the shader for one chunk. */
  protected createShader(chunk: TerrainChunkData): Shader {
    return new TerrainShader(this.gl, this.material, chunk);
  }

  /**
   * Compiles the chunks' shaders again, after changing `material.triplanar`.
   */
  recompile(): void {
    for (const e of this.chunkEntities.values()) e.getBehaviour(TerrainChunkRenderer)?.shader?.recompile();
  }

  /** Adds a chunk at a grid cell (joined to its neighbours) and its entity. */
  addChunk(cx: number, cz: number, height = 0): TerrainChunkData {
    const c = this.grid.add(cx, cz, height);
    this.sync();
    return c;
  }

  /**
   * Adds a chunk at a free cell and fills it from `height` (terrain-space x, z
   * → height, such as a `heightField`), bent within `blend` metres of the
   * borders it shares so it meets the ground there exactly. Not undone.
   */
  growChunk(cx: number, cz: number, height: (x: number, z: number) => number, blend = 32): TerrainChunkData {
    if (this.grid.get(cx, cz)) throw new Error(`there is a chunk at ${cx},${cz} already`);
    this.grid.add(cx, cz);
    const c = fillChunk(this.grid, cx, cz, height, blend);
    const n = this.settings.resolution;
    touchAround(this.grid, { i0: cx * n, j0: cz * n, i1: (cx + 1) * n, j1: (cz + 1) * n });
    this.sync();
    return c;
  }

  removeChunk(cx: number, cz: number): void {
    this.grid.remove(cx, cz);
    this.sync();
  }

  /** The renderer of a chunk, once its entity exists. */
  rendererOf(cx: number, cz: number): TerrainChunkRenderer | undefined {
    return this.chunkEntities.get(TerrainGrid.key(cx, cz))?.getBehaviour(TerrainChunkRenderer);
  }

  /** Redraws every chunk now (after writing heights directly). */
  refreshAll(): void {
    for (const e of this.chunkEntities.values()) e.getBehaviour(TerrainChunkRenderer)?.refresh(true);
  }

  // ---- World space ----

  /** A world point in the terrain's own space. */
  toLocal(point: vec3, out = vec3.create()): vec3 {
    const inv = mat4.invert(mat4.create(), this.transform.modelMatrix);
    return vec3.transformMat4(out, point, inv ?? mat4.create());
  }

  /**
   * The world height of the ground under world (x, z), or undefined off the
   * terrain or over a hole (unless `throughHoles`: then where the ground
   * would be).
   */
  heightAt(x: number, z: number, throughHoles = false): number | undefined {
    const m = this.transform.modelMatrix;
    const local = this.toLocal(vec3.fromValues(x, m[13], z));
    if (!throughHoles && this.grid.holeAt(local[0], local[2])) return undefined;
    const h = this.grid.heightAt(local[0], local[2]);
    if (h === undefined) return undefined;
    return vec3.transformMat4(vec3.create(), vec3.fromValues(local[0], h, local[2]), m)[1];
  }

  /** The world normal of the ground under world (x, z). */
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
   * Where a world ray first meets the ground, by stepping along it and then
   * halving the step (for the brush and picking). Undefined if it misses
   * within `maxDistance` m. Rays go down through holes; with `overHoles`
   * holes count as ground (to aim at a hole and fill it).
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

  /** Whether there is a hole in the ground under world (x, z). */
  holeAt(x: number, z: number): boolean {
    const local = this.toLocal(vec3.fromValues(x, this.transform.modelMatrix[13], z));
    return this.grid.holeAt(local[0], local[2]);
  }

  /** Starts a brush stroke (one undo step): 'heights' to sculpt, 'splat' to paint, 'holes' to cut holes. */
  beginStroke(kind: StrokeKind): void {
    this.history.begin(kind);
  }

  endStroke(): void {
    this.history.end();
  }

  /** One step of a sculpting tool at a world point. `target` is the world height `flatten` pulls to. */
  sculptAt(tool: SculptTool, point: vec3, brush: BrushSettings, dt: number, target?: number): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    this.history.saveAround(this.grid, local[0], local[2], b.radius);
    const t = target === undefined ? 0 : this.toLocal(vec3.fromValues(point[0], target, point[2]))[1];
    return !!sculpt(this.grid, tool, local[0], local[2], b, dt, t);
  }

  /**
   * Cuts holes within `radius` (world) of a world point, or fills them with
   * `fill`. Inside the stroke already open (begun with 'holes'), or as its
   * own undo step.
   */
  holesAt(point: vec3, radius: number, fill = false): boolean {
    const local = this.toLocal(point);
    const r = radius / (this.transform.worldScale?.[0] || 1);
    const step = () => {
      this.history.saveAround(this.grid, local[0], local[2], r);
      return cutHoles(this.grid, local[0], local[2], r, !fill).length > 0;
    };
    if (this.history.isOpen) return step();
    this.history.begin('holes');
    const done = step();
    this.history.end();
    return done;
  }

  /** Fills every hole (one undo step). */
  clearHoles(): void {
    this.history.begin('holes');
    for (const c of this.grid.all()) if (c.holes) { this.history.save(c); c.setHoles(null); }
    this.history.end();
  }

  /** One step of painting a layer (or erasing the painting) at a world point. */
  paintAt(layer: number, point: vec3, brush: BrushSettings, dt: number, erase = false): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    this.history.saveAround(this.grid, local[0], local[2], b.radius);
    return paint(this.grid, layer, local[0], local[2], b, dt, erase).length > 0;
  }

  /**
   * One step of painting plants at a world point: `draw` adds trees or grass
   * whatever the layers say, `erase` takes them away and `restore` leaves it
   * to the layers again. Inside a stroke begun with 'plants', or its own undo step.
   */
  paintPlantsAt(channel: PlantChannel, point: vec3, brush: BrushSettings, dt: number, mode: PlantPaintMode): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    const step = () => {
      this.history.saveAround(this.grid, local[0], local[2], b.radius);
      return paintPlants(this.grid, plantChannelIndex(channel), local[0], local[2], b, dt, mode).length > 0;
    };
    if (this.history.isOpen) return step();
    this.history.begin('plants');
    const done = step();
    this.history.end();
    return done;
  }

  /** Clears the painted plants of a channel (or both), back to the layers (one undo step). */
  clearPlants(channel?: PlantChannel): void {
    this.history.begin('plants');
    for (const c of this.grid.all()) {
      if (!c.plants) continue;
      this.history.save(c);
      if (!channel) { c.setPlants(null); continue; }
      const mask = c.plants.slice(), k = plantChannelIndex(channel);
      for (let i = k; i < mask.length; i += PLANT_CHANNELS) mask[i] = PLANTS_NEUTRAL;
      c.setPlants(mask);
    }
    this.history.end();
  }

  /** Whether any chunk has painted plants (of a channel, or either). */
  hasPaintedPlants(channel?: PlantChannel): boolean {
    const k = channel ? plantChannelIndex(channel) : -1;
    return this.grid.all().some((c) => {
      if (!c.plants) return false;
      if (k < 0) return true;
      for (let i = k; i < c.plants.length; i += PLANT_CHANNELS) if (c.plants[i] !== PLANTS_NEUTRAL) return true;
      return false;
    });
  }

  /** One step of the terrace brush at a world point: flat steps `step` metres apart (world). */
  terraceAt(point: vec3, brush: BrushSettings, dt: number, step: number): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    this.history.saveAround(this.grid, local[0], local[2], b.radius);
    return !!terrace(this.grid, local[0], local[2], b, dt, step / (this.transform.worldScale?.[1] || 1));
  }

  /**
   * One step of erosion at a world point: about `EROSION.rate` drops a second
   * for a 14 m brush (as many more as its area is larger), at most
   * `EROSION.maxDrops` a step. `random` gives 0 to 1 (seeded for tests).
   */
  erodeAt(point: vec3, brush: BrushSettings, dt: number, random: () => number = Math.random): boolean {
    const local = this.toLocal(point);
    const scale = this.transform.worldScale?.[0] || 1;
    const b = { ...brush, radius: brush.radius / scale };
    // Drops run up to 1.5 radii out: the chunks there are saved too.
    this.history.saveAround(this.grid, local[0], local[2], b.radius * 1.6);
    const drops = Math.min(EROSION.maxDrops, Math.round(EROSION.rate * dt * (brush.radius / 14) ** 2));
    return !!erode(this.grid, local[0], local[2], b, drops, random);
  }

  /**
   * A stamp of `radius` and `height` (negative digs it in) at a world point,
   * as one undo step (or within the stroke already open).
   */
  stampAt(shape: StampShape, point: vec3, radius: number, height: number): boolean {
    const local = this.toLocal(point);
    const r = radius / (this.transform.worldScale?.[0] || 1);
    return this.oneStep(() => {
      this.history.saveAround(this.grid, local[0], local[2], r);
      return !!stamp(this.grid, shape, local[0], local[2], r, height / (this.transform.worldScale?.[1] || 1));
    });
  }

  /**
   * A straight ramp between two world points, each at its own height: `width`
   * (world) either side of the line, its edges as soft as `hardness` leaves
   * them, as one undo step (or within the stroke already open).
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
      return !!ramp(this.grid, { x: a[0], z: a[2], h: a[1] }, { x: b[0], z: b[2], h: b[1] }, w, hardness);
    });
  }

  /** Runs an edit as its own undo step, or inside the stroke already open. */
  private oneStep(edit: () => boolean): boolean {
    if (this.history.isOpen) return edit();
    this.history.begin('heights');
    const done = edit();
    this.history.end();
    return done;
  }

  undo(): boolean { return this.history.undo(this.grid); }
  redo(): boolean { return this.history.redo(this.grid); }

  /**
   * What the ground is at a terrain-space point, as drawn: each layer's weight
   * (0 to 1, summing to 1), the painting over the rules. All zero off the
   * terrain and over a hole. What plants use to know where they grow.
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
    terrainAutoWeights(this.material.layers, world[1] - m[13], slope, ruleNoise(world[0], world[1], world[2]), this.scratchWeights, biomes ?? undefined, biomes ? this.material.biomeLayers : undefined);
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
   * "Apply the rules": writes what the rules give into the painting, so it
   * can be touched up by hand from there (one undo step).
   */
  bakeRules(): void {
    const m = this.transform.modelMatrix;
    const layers = this.material.layers;
    const nrm = vec3.create(), world = vec3.create();
    this.history.begin('splat');
    for (const c of this.grid.all()) this.history.save(c);
    fillSplat(this.grid, (x, z, out) => {
      const h = this.grid.heightAt(x, z) ?? 0;
      this.grid.normalAt(x, z, nrm);
      const slope = Math.acos(Math.min(Math.max(nrm[1], 0), 1)) * 180 / Math.PI;
      vec3.transformMat4(world, vec3.fromValues(x, h, z), m);
      return terrainAutoWeights(layers, world[1] - m[13], slope, ruleNoise(world[0], world[1], world[2]), out);
    });
    this.history.end();
  }

  /** Clears the painting, back to the rules (one undo step). */
  clearPainting(): void {
    this.history.begin('splat');
    for (const c of this.grid.all()) this.history.save(c);
    clearSplat(this.grid);
    this.history.end();
  }

  /** Shows the brush on the ground at a world point (or hides it with null). */
  showBrush(point: vec3 | null, radius = 0): void {
    this.material.brush = point ? [point[0], point[2], radius, 1] : [0, 0, 0, 0];
  }

  // ---- Chunk entities ----

  /** Makes or removes chunk entities to match the grid, once the terrain is in a scene. */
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

  /** Sets this terrain's part of a quality preset (`Scene.applyQuality`): LOD bias and triplanar. */
  applyTerrainQuality(q: TerrainQuality): void {
    this.lodBias = q.lodBias;
    this.applyLod();
    // The chunks' shaders see the new triplanar and compile the variant once.
    this.material.triplanar = q.triplanar;
  }

  /** Applies lodDistances × lodBias to every chunk. */
  applyLod(only?: TerrainChunkRenderer): void {
    const d = this.lodDistances.map((k) => k * this.settings.size * this.lodBias);
    const set = (r: TerrainChunkRenderer) => { r.lodDistances = d; };
    if (only) set(only);
    else for (const e of this.chunkEntities.values()) { const r = e.getBehaviour(TerrainChunkRenderer); if (r) set(r); }
  }

  override destroy(): void {
    const scene = this.parent?.scene;
    for (const e of this.chunkEntities.values()) {
      scene?.removeEntity(e);
      e.transform.setParent(null);
    }
    this.chunkEntities.clear();
    this.colliderVersions.clear();
    for (const st of this.caveStates.values()) this.dropCaveEntity(st.entity);
    this.caveStates.clear();
    super.destroy();
  }

  // ---- Saving ----

  /** The chunks as saved data. */
  saveChunks(): SavedTerrainChunk[] {
    return this.grid.all().map((c) => ({
      cx: c.cx,
      cz: c.cz,
      heights: toBase64(new Uint8Array(encodeHeights(c.heights, this.settings.heightRange).buffer)),
      // Unpainted chunks (most) keep no splat.
      splat: c.splat[0].some((v) => v) || c.splat[1].some((v) => v) ? [toBase64(c.splat[0]), toBase64(c.splat[1])] : undefined,
      holes: c.holes?.some((v) => v === 1) ? toBase64(packHoleBits(c.holes)) : undefined,
      plants: c.plants ? toBase64(c.plants) : undefined,
      biome: c.biome >= 0 ? c.biome : undefined,
    }));
  }

  /**
   * Replaces the grid's chunks with saved ones. The chunks' entities are made
   * again (their renderers hold the chunks they drew), on the next `sync`.
   */
  loadChunks(saved: SavedTerrainChunk[]): void {
    const scene = this.parent?.scene;
    for (const e of this.chunkEntities.values()) {
      scene?.removeEntity(e);
      e.transform.setParent(null);
    }
    this.chunkEntities.clear();
    this.colliderVersions.clear();
    for (const c of this.grid.all()) this.grid.remove(c.cx, c.cz);
    for (const s of saved) {
      const c = this.grid.add(s.cx, s.cz);
      const bytes = fromBase64(s.heights);
      decodeHeights(new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2), this.settings.heightRange, c.heights);
      if (s.splat) {
        c.splat[0].set(fromBase64(s.splat[0]).subarray(0, c.splat[0].length));
        c.splat[1].set(fromBase64(s.splat[1]).subarray(0, c.splat[1].length));
      }
      if (typeof s.biome === 'number' && s.biome >= 0) c.biome = s.biome;
      if (s.holes) c.setHoles(unpackHoleBits(fromBase64(s.holes), this.settings.resolution ** 2));
      if (s.plants) {
        const mask = fromBase64(s.plants);
        const texels = this.settings.splatResolution ** 2;
        if (mask.length === texels * PLANT_CHANNELS) c.setPlants(mask);
        else if (mask.length === texels * OLD_PLANT_CHANNELS) {
          // Saved before stones and rocks: trees and grass, the new channels as the layers say.
          const wide = new Uint8Array(texels * PLANT_CHANNELS).fill(PLANTS_NEUTRAL);
          for (let i = 0; i < texels; i++) for (let k = 0; k < OLD_PLANT_CHANNELS; k++) wide[i * PLANT_CHANNELS + k] = mask[i * OLD_PLANT_CHANNELS + k];
          c.setPlants(wide);
        }
      }
      c.heightVersion++;
      c.splatVersion++;
    }
  }

  override toJsonObject(): JsonSerializedData {
    return {
      ...this.serializeAutomatically(),
      settings: { ...this.settings },
      material: this.material.toJsonObject(),
      chunks: this.saveChunks(),
      caves: this.caves.length ? this.saveCaves() : undefined,
      relief: this.relief ? { ...this.relief, ...(this.relief.biomes ? { biomes: cloneBiomeOptions(this.relief.biomes) } : {}) } : undefined,
    };
  }

  override fromJson(jsonObject: JsonSerializedData): void {
    super.fromJson(jsonObject);
    const { settings, material, chunks, caves, relief, ...rest } = jsonObject as any;
    if (caves) this.loadCaves(caves);
    this.relief = relief && typeof relief === 'object' ? { ...relief } : null;
    if (this.relief && 'biomes' in this.relief) {
      const biomes = readBiomeOptions(this.relief.biomes);
      if (biomes) this.relief.biomes = biomes; else delete this.relief.biomes;
    }
    this.deserializeAutomatically(rest);
    if (settings) this.grid = new TerrainGrid({ ...DEFAULT_TERRAIN_SETTINGS, ...settings });
    if (material) void this.material.fromJson(material);
    if (chunks) this.pending = chunks;
  }
}

function cloneCaves(caves: TerrainCave[]): TerrainCave[] {
  return caves.map((c) => ({
    nodes: c.nodes.map((n) => ({ x: n.x, y: n.y, z: n.z, r: n.r, ...(n.kind ? { kind: n.kind } : {}) })),
    edges: c.edges.map(([a, b]) => [a, b] as [number, number]),
    ...(c.rough !== undefined ? { rough: c.rough } : {}),
    ...(c.seed !== undefined ? { seed: c.seed } : {}),
  }));
}

function sameMask(a: Uint8Array | null, b: Uint8Array | null): boolean {
  if (!a || !b) return !a && !b;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * The open cells (1) to one bit per cell, low bit first. Edges (2) are not
 * kept: the caves that make them make them again.
 */
export function packHoleBits(cells: Uint8Array): Uint8Array {
  const out = new Uint8Array(Math.ceil(cells.length / 8));
  for (let i = 0; i < cells.length; i++) if (cells[i] === 1) out[i >> 3] |= 1 << (i & 7);
  return out;
}

export function unpackHoleBits(bits: Uint8Array, count: number): Uint8Array {
  const out = new Uint8Array(count);
  for (let i = 0; i < count; i++) out[i] = (bits[i >> 3] >> (i & 7)) & 1;
  return out;
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function fromBase64(text: string): Uint8Array {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
