// Terrain data: square chunks of heights laid out on a grid. No WebGL here, so
// it is tested in Node.
//
// A chunk at grid cell (cx, cz) covers x from cx·size to (cx+1)·size and z the
// same, in the terrain's local space. It holds (N+1)2 heights in metres, N the
// resolution (a power of two), row by row along z: vertex (i, j) is at
// x = cx·size + i·size/N, z = cz·size + j·size/N and is heights[j·(N+1) + i].
// Neighbouring chunks share their border row: both keep a copy and every write
// goes to all the copies, so they never part.
//
// The surface between vertices is the mesh's: each cell is split into two
// triangles along the diagonal from (i, j) to (i+1, j+1), so heightAt matches
// what is drawn and what the physics collides with.
//
// A chunk can have holes: cells (i, j) — the square from vertex (i, j) to
// (i+1, j+1) — where there is no ground, so a cave can open under them. A
// cell is open (1: no ground at all, not drawn) or on the edge of a hole (2:
// partly air; drawn, and the shader cuts the caves' air out of it). Each cell
// belongs to one chunk only, so holes need no copies across borders.
import { vec3 } from 'gl-matrix';
import type { BiomeOverride } from './terrain-biomes';
import { TerrainHeights } from './terrain-heights';
import { PLANT_CHANNELS, PLANTS_NEUTRAL } from './plant-channels';

/** Settings shared by every chunk of a terrain. */
export interface TerrainSettings {
  /** Cells per chunk side, a power of two (64, 128, 256). */
  resolution: number;
  /** A chunk's side in metres. */
  size: number;
  /** The range heights are kept in when saved as 16 bits (m). Saving widens it when the ground is out of it. */
  heightRange: [number, number];
  /** Splat texels per chunk side (the painted layers). */
  splatResolution: number;
}

/** Default settings for terrain generation. */
export const DEFAULT_TERRAIN_SETTINGS: TerrainSettings = {
  resolution: 128,
  size: 128,
  heightRange: [-64, 192],
  splatResolution: 128,
};

/** Most layers a terrain can have: two RGBA splat textures. */
export const MAX_TERRAIN_LAYERS = 8;

/**
 * Represents the data for a single chunk of the terrain.
 */
export class TerrainChunkData {
  /** (N+1)2 heights in metres, row by row along z. */
  readonly heights: Float32Array;
  /**
   * The painted weights of the 8 layers: splat[0] holds layers 0–3 and
   * splat[1] layers 4–7, RGBA8, splatResolution2 texels each. Their sum (0 to
   * 1) is how much the painting covers the automatic rules there.
   */
  readonly splat: [Uint8Array, Uint8Array];
  /** Goes up on every change to the heights (renderers and colliders follow it). */
  heightVersion = 0;
  /** Goes up on every change to the splat. */
  splatVersion = 0;
  /**
   * The holes: one byte per cell (N2, row by row along z): 0 ground, 1 open
   * (no ground), 2 the edge of a hole (partly air). Null while the chunk has
   * none (most chunks).
   */
  holes: Uint8Array | null = null;
  /**
   * Goes up on every change to the holes. A change to the holes is a change
   * to the ground too: heightVersion goes up with it, so colliders and plants
   * follow without knowing about holes.
   */
  holeVersion = 0;
  /**
   * Plants painted by hand over what the layers give: two bytes per splat
   * texel (PLANT_CHANNELS: trees, grass, stones, rocks), 128 as the layers say, 0 none,
   * 255 as if the ground suited them fully. Null while nothing is painted.
   */
  plants: Uint8Array | null = null;
  /** Which one was painted (PaintedKinds), a byte for each of `plants`: 0 for any. Null while none was chosen. */
  plantKinds: Uint8Array | null = null;
  /** Goes up on every change to the plants. */
  plantsVersion = 0;
  /**
   * The chunk's own biome (an index into the terrain's biomes), which fills
   * it and fades out into its neighbours; -1 (most chunks) for what the base
   * noise gives. Saved.
   */
  biome = -1;
  /**
   * The biomes' weights over the chunk, BIOME_MAP_SIZE2 RGBA8 texels (its
   * corners on the chunk's corners), made by the terrain from its biomes;
   * null without biomes. Not saved.
   */
  biomeMap: Uint8Array | null = null;
  /** Goes up on every change to the biome map. */
  biomeVersion = 0;

  /**
   * Creates a new terrain chunk data structure.
   * @param cx The chunk's X grid coordinate.
   * @param cz The chunk's Z grid coordinate.
   * @param settings The terrain settings to use for this chunk.
   */
  constructor(readonly cx: number, readonly cz: number, readonly settings: TerrainSettings) {
    const n = settings.resolution + 1;
    this.heights = new Float32Array(n * n);
    const s = settings.splatResolution;
    this.splat = [new Uint8Array(s * s * 4), new Uint8Array(s * s * 4)];
  }

  /** Gets the resolution (N) of the chunk. */
  get resolution(): number { return this.settings.resolution; }
  /** Gets the side length of the chunk in metres. */
  get size(): number { return this.settings.size; }
  /** Metres between vertices. */
  get spacing(): number { return this.settings.size / this.settings.resolution; }
  /** The chunk's corner with the lowest x and z, in terrain space. */
  get originX(): number { return this.cx * this.settings.size; }
  /** The chunk's corner with the lowest x and z, in terrain space. */
  get originZ(): number { return this.cz * this.settings.size; }

  /**
   * Retrieves the height of a vertex at local coordinates (i, j) within the chunk.
   * @param i The vertex index along the X axis (0 to N).
   * @param j The vertex index along the Z axis (0 to N).
   * @returns The height in metres, clamped to the chunk boundaries.
   */
  vertex(i: number, j: number): number {
    const n = this.settings.resolution;
    i = i < 0 ? 0 : i > n ? n : i;
    j = j < 0 ? 0 : j > n ? n : j;
    return this.heights[j * (n + 1) + i];
  }

  /**
   * Checks if the cell at local coordinates (i, j) is completely open (a hole).
   * @param i The cell index along the X axis (0 to N-1).
   * @param j The cell index along the Z axis (0 to N-1).
   * @returns True if the cell is open (value 1 in holes array), false otherwise.
   */
  isOpen(i: number, j: number): boolean {
    const n = this.settings.resolution;
    if (!this.holes || i < 0 || j < 0 || i >= n || j >= n) return false;
    return this.holes[j * n + i] === 1;
  }

  /**
   * Checks if the cell at local coordinates (i, j) is part of a hole or on its edge.
   * @param i The cell index along the X axis (0 to N-1).
   * @param j The cell index along the Z axis (0 to N-1).
   * @returns True if the cell is a hole or edge (value 1 or 2), false otherwise.
   */
  isHole(i: number, j: number): boolean {
    const n = this.settings.resolution;
    if (!this.holes || i < 0 || j < 0 || i >= n || j >= n) return false;
    return this.holes[j * n + i] !== 0;
  }

  /**
   * Checks if there is a hole or hole edge at a specific terrain-space coordinate (u, v)
   * relative to the chunk's origin.
   * @param u The local X coordinate in metres.
   * @param v The local Z coordinate in metres.
   * @returns True if a hole or edge exists at that location.
   */
  holeAtLocal(u: number, v: number): boolean {
    if (!this.holes) return false;
    const n = this.settings.resolution;
    const i = Math.min(Math.max(Math.floor(u / this.spacing), 0), n - 1);
    const j = Math.min(Math.max(Math.floor(v / this.spacing), 0), n - 1);
    return this.holes[j * n + i] !== 0;
  }

  /**
   * Sets the hole status for a cell (i, j).
   * @param i The cell index along the X axis.
   * @param j The cell index along the Z axis.
   * @param hole True to make it open (hole), false to fill it with ground.
   * @returns True if the state of the cell changed, false otherwise.
   */
  setHole(i: number, j: number, hole: boolean): boolean {
    const n = this.settings.resolution;
    if (i < 0 || j < 0 || i >= n || j >= n) return false;
    if (!this.holes) {
      if (!hole) return false;
      this.holes = new Uint8Array(n * n);
    }
    const k = j * n + i;
    if (this.holes[k] === (hole ? 1 : 0)) return false;
    this.holes[k] = hole ? 1 : 0;
    if (!hole && !this.holes.some((v) => v)) this.holes = null;
    this.holeVersion++;
    this.heightVersion++;
    return true;
  }

  /**
   * Replaces the entire hole mask for the chunk.
   * @param mask The new hole mask (Uint8Array or null).
   */
  setHoles(mask: Uint8Array | null): void {
    const n = this.settings.resolution;
    if (mask && mask.length !== n * n) throw new Error(`a hole mask needs ${n * n} cells, got ${mask.length}`);
    this.holes = mask && mask.some((v) => v) ? mask.slice() : null;
    this.holeVersion++;
    this.heightVersion++;
  }

  /**
   * Retrieves the painted plant value for a specific channel at local coordinates (u, v).
   * @param u The local X coordinate in metres.
   * @param v The local Z coordinate in metres.
   * @param channel The index of the plant channel (0-3).
   * @returns The normalized plant value (-1.0 to 1.0), or 0 if no plants are painted.
   */
  plantsAtLocal(u: number, v: number, channel: number): number {
    if (!this.plants) return 0;
    const s = this.settings.splatResolution, texel = this.settings.size / s;
    const i = Math.min(Math.max(Math.floor(u / texel), 0), s - 1);
    const j = Math.min(Math.max(Math.floor(v / texel), 0), s - 1);
    const b = this.plants[(j * s + i) * PLANT_CHANNELS + channel];
    return b < PLANTS_NEUTRAL ? b / PLANTS_NEUTRAL - 1 : (b - PLANTS_NEUTRAL) / (255 - PLANTS_NEUTRAL);
  }

  /**
   * Which one is painted at local coordinates: its mark, 0 for any.
   * @param channel The index of the plant channel (0-3).
   */
  plantKindAtLocal(u: number, v: number, channel: number): number {
    if (!this.plantKinds) return 0;
    const s = this.settings.splatResolution, texel = this.settings.size / s, at = (t: number) => Math.min(Math.max(Math.floor(t / texel), 0), s - 1);
    return this.plantKinds[(at(v) * s + at(u)) * PLANT_CHANNELS + channel];
  }

  /** Replaces which ones are painted, or null for any. */
  setPlantKinds(kinds: Uint8Array | null): void {
    const n = this.settings.splatResolution ** 2 * PLANT_CHANNELS;
    if (kinds && kinds.length !== n) throw new Error(`the painted kinds need ${n} bytes, got ${kinds.length}`);
    this.plantKinds = kinds?.some((v) => v) ? kinds.slice() : null;
    this.plantsVersion++;
  }

  /**
   * Replaces the entire plant mask for the chunk.
   * @param mask The new plant mask (Uint8Array or null).
   */
  setPlants(mask: Uint8Array | null): void {
    const s = this.settings.splatResolution;
    if (mask && mask.length !== s * s * PLANT_CHANNELS) throw new Error(`a plant mask needs ${s * s * PLANT_CHANNELS} bytes, got ${mask.length}`);
    this.plants = mask && mask.some((v) => v !== PLANTS_NEUTRAL) ? mask.slice() : null;
    this.plantsVersion++;
  }

  /**
   * Calculates the minimum and maximum height values stored in the chunk.
   * @returns A tuple containing [lowest height, highest height].
   */
  heightBounds(): [number, number] {
    let lo = Infinity, hi = -Infinity;
    for (const h of this.heights) { if (h < lo) lo = h; if (h > hi) hi = h; }
    return [lo, hi];
  }

  /**
   * Calculates the height of the terrain surface at a local coordinate (u, v).
   * @param u The local X coordinate in metres.
   * @param v The local Z coordinate in metres.
   * @returns The interpolated height in metres.
   */
  heightAtLocal(u: number, v: number): number {
    const n = this.settings.resolution;
    const gx = Math.min(Math.max(u / this.spacing, 0), n);
    const gz = Math.min(Math.max(v / this.spacing, 0), n);
    const i = Math.min(Math.floor(gx), n - 1);
    const j = Math.min(Math.floor(gz), n - 1);
    return TerrainHeights.inCell(this.vertex(i, j), this.vertex(i + 1, j), this.vertex(i, j + 1), this.vertex(i + 1, j + 1), gx - i, gz - j);
  }
}

/**
 * Manages the collection of terrain chunks across a grid.
 * Provides methods to query terrain properties in world space (terrain space)
 * and at global vertex coordinates.
 */
export class TerrainGrid {
  private readonly chunks = new Map<string, TerrainChunkData>();

  /**
   * Creates a new TerrainGrid.
   * @param settings The terrain settings to use for all chunks in this grid.
   */
  constructor(readonly settings: TerrainSettings = { ...DEFAULT_TERRAIN_SETTINGS }) {
    const n = settings.resolution;
    if (n < 2 || (n & (n - 1)) !== 0) throw new Error(`Terrain resolution must be a power of two, got ${n}`);
  }

  /**
   * Generates a unique string key for a chunk based on its grid coordinates.
   * @param cx The X chunk coordinate.
   * @param cz The Z chunk coordinate.
   * @returns A string key.
   */
  static key(cx: number, cz: number): string { return `${cx},${cz}`; }

  /**
   * Retrieves a chunk at the given grid coordinates.
   * @param cx The X chunk coordinate.
   * @param cz The Z chunk coordinate.
   * @returns The TerrainChunkData instance, or undefined if it doesn't exist.
   */
  get(cx: number, cz: number): TerrainChunkData | undefined { return this.chunks.get(TerrainGrid.key(cx, cz)); }

  /**
   * Returns an array of all currently loaded chunks.
   * @returns An array of TerrainChunkData objects.
   */
  all(): TerrainChunkData[] { return [...this.chunks.values()]; }

  /**
   * Gets the total number of chunks currently loaded in the grid.
   * @returns The count of chunks.
   */
  get count(): number { return this.chunks.size; }

  /**
   * Widens `settings.heightRange`, to whole metres, until every height fits: the
   * 16 bit heights (saved or exported) would cut what is outside it. One range
   * for the whole terrain keeps the chunks' shared borders equal.
   * @returns The range.
   */
  fitHeightRange(): [number, number] {
    const [lo, hi] = this.settings.heightRange;
    let min = lo, max = hi;
    for (const c of this.chunks.values()) {
      for (const h of c.heights) {
        if (h < min) min = h;
        if (h > max) max = h;
      }
    }
    // Heights read back from 16 bits may miss the range by a rounding.
    const slack = (hi - lo) / 65535;
    if (min < lo - slack || max > hi + slack) {
      this.settings.heightRange = [min < lo - slack ? Math.floor(min) : lo, max > hi + slack ? Math.ceil(max) : hi];
    }
    return this.settings.heightRange;
  }

  /**
   * Adds a chunk at the specified grid location, initializing it to a flat height.
   * It ensures border vertices match existing neighbors.
   * @param cx The X chunk coordinate.
   * @param cz The Z chunk coordinate.
   * @param height The initial height for the chunk.
   * @returns The existing chunk if one was found, or the newly created chunk.
   */
  add(cx: number, cz: number, height = 0): TerrainChunkData {
    const had = this.get(cx, cz);
    if (had) return had;
    const c = new TerrainChunkData(cx, cz, this.settings);
    c.heights.fill(height);
    this.chunks.set(TerrainGrid.key(cx, cz), c);
    const n = this.settings.resolution;
    // Every vertex on the border that another chunk also holds takes its value.
    for (let k = 0; k <= n; k++) {
      for (const [i, j] of [[k, 0], [k, n], [0, k], [n, k]]) {
        const h = this.sharedHeight(c, i, j);
        if (h !== undefined) c.heights[j * (n + 1) + i] = h;
      }
    }
    return c;
  }

  /**
   * Puts back a chunk that was taken out of this grid, with all that is in it.
   * @param chunk The chunk that `remove` took out.
   */
  put(chunk: TerrainChunkData): void { this.chunks.set(TerrainGrid.key(chunk.cx, chunk.cz), chunk); }

  /**
   * Removes a chunk from the grid at the specified coordinates.
   * @param cx The X chunk coordinate.
   * @param cz The Z chunk coordinate.
   * @returns True if the chunk was found and removed, false otherwise.
   */
  remove(cx: number, cz: number): boolean { return this.chunks.delete(TerrainGrid.key(cx, cz)); }

  /**
   * Finds all adjacent grid cells that do not currently have a chunk loaded.
   * @returns An array of [cx, cz] coordinates for free neighbours.
   */
  freeNeighbours(): [number, number][] {
    const out = new Map<string, [number, number]>();
    for (const c of this.chunks.values()) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = c.cx + dx, z = c.cz + dz;
        if (!this.get(x, z)) out.set(TerrainGrid.key(x, z), [x, z]);
      }
    }
    return [...out.values()];
  }

  /**
   * Retrieves a list of chunks that have custom biome overrides defined.
   * @returns An array of objects describing the biome override regions.
   */
  biomeOverrides(): BiomeOverride[] {
    const size = this.settings.size;
    return this.all().filter((c) => c.biome >= 0)
      .map((c) => ({ x0: c.cx * size, z0: c.cz * size, x1: (c.cx + 1) * size, z1: (c.cz + 1) * size, biome: c.biome }));
  }

  /**
   * Determines the grid cell coordinates (cx, cz) corresponding to a world-space point (x, z).
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @returns A tuple [cx, cz] representing the chunk coordinates.
   */
  cellAt(x: number, z: number): [number, number] {
    return [Math.floor(x / this.settings.size), Math.floor(z / this.settings.size)];
  }

  /**
   * Checks if there is a hole or hole edge at a specific world-space coordinate (x, z).
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @returns True if a hole exists at that location, false otherwise.
   */
  holeAt(x: number, z: number): boolean {
    const [cx, cz] = this.cellAt(x, z);
    const c = this.get(cx, cz);
    return !!c && c.holeAtLocal(x - c.originX, z - c.originZ);
  }

  /** Which one is painted in at (x, z): its mark, 0 for any or where none is painted in. */
  plantKindAt(x: number, z: number, channel: number): number {
    const [cx, cz] = this.cellAt(x, z), c = this.get(cx, cz);
    if (!c?.plantKinds || c.plantsAtLocal(x - c.originX, z - c.originZ, channel) <= 0) return 0;
    return c.plantKindAtLocal(x - c.originX, z - c.originZ, channel);
  }

  /**
   * Retrieves the painted plant value for a specific channel at a world-space coordinate (x, z).
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @param channel The index of the plant channel (0-3).
   * @returns The normalized plant value (-1.0 to 1.0), or 0 if no chunk exists at that location.
   */
  plantsAt(x: number, z: number, channel: number): number {
    const [cx, cz] = this.cellAt(x, z);
    const c = this.get(cx, cz);
    return c ? c.plantsAtLocal(x - c.originX, z - c.originZ, channel) : 0;
  }

  /**
   * Retrieves the height of the terrain surface at a world-space coordinate (x, z).
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @returns The interpolated height in metres, or undefined if no chunk covers the point.
   */
  heightAt(x: number, z: number): number | undefined {
    const [cx, cz] = this.cellAt(x, z);
    const c = this.get(cx, cz);
    return c?.heightAtLocal(x - c.originX, z - c.originZ);
  }

  /**
   * Calculates the surface normal at a world-space coordinate (x, z).
   * @param x The world X coordinate.
   * @param z The world Z coordinate.
   * @param out An external vec3 object to store the result.
   * @returns The normalized surface normal vector, or undefined if no chunk covers the point.
   */
  normalAt(x: number, z: number, out = vec3.create()): vec3 | undefined {
    const [cx, cz] = this.cellAt(x, z);
    const c = this.get(cx, cz);
    if (!c) return undefined;
    const n = this.settings.resolution;
    const gx = (x - c.originX) / c.spacing, gz = (z - c.originZ) / c.spacing;
    const i = Math.min(Math.floor(gx), n - 1), j = Math.min(Math.floor(gz), n - 1);
    const fx = gx - i, fz = gz - j;
    const a = vec3.create();
    out[0] = out[1] = out[2] = 0;
    const add = (di: number, dj: number, w: number) => {
      this.vertexNormal(c.cx * n + i + di, c.cz * n + j + dj, a);
      vec3.scaleAndAdd(out, out, a, w);
    };
    add(0, 0, (1 - fx) * (1 - fz)); add(1, 0, fx * (1 - fz)); add(0, 1, (1 - fx) * fz); add(1, 1, fx * fz);
    return vec3.normalize(out, out);
  }

  // ---- Global vertices (gi = cx·N + i) ----

  /**
   * Finds all chunks that contain the global vertex at (gi, gj).
   * A vertex can be held by one, two (on an edge), or four (at a corner) chunks.
   * @param gi The global X vertex index.
   * @param gj The global Z vertex index.
   * @returns An array of tuples: [ChunkData, local_i, local_j] for each holder.
   */
  holders(gi: number, gj: number): [TerrainChunkData, number, number][] {
    const n = this.settings.resolution;
    const out: [TerrainChunkData, number, number][] = [];
    const xs = [Math.floor(gi / n)];
    if (gi % n === 0) xs.push(gi / n - 1);
    const zs = [Math.floor(gj / n)];
    if (gj % n === 0) zs.push(gj / n - 1);
    for (const cx of xs) for (const cz of zs) {
      const c = this.get(cx, cz);
      if (c) out.push([c, gi - cx * n, gj - cz * n]);
    }
    return out;
  }

  /**
   * Retrieves the height of a vertex at global coordinates (gi, gj).
   * @param gi The global X vertex index.
   * @param gj The global Z vertex index.
   * @returns The height in metres, or undefined if no chunk holds that vertex.
   */
  vertexHeight(gi: number, gj: number): number | undefined {
    const h = this.holders(gi, gj)[0];
    if (!h) return undefined;
    const [c, i, j] = h;
    return c.heights[j * (this.settings.resolution + 1) + i];
  }

  /**
   * Sets the height of a global vertex (gi, gj) across all chunks that contain it.
   * @param gi The global X vertex index.
   * @param gj The global Z vertex index.
   * @param height The new height value.
   */
  setVertexHeight(gi: number, gj: number, height: number): void {
    const n1 = this.settings.resolution + 1;
    for (const [c, i, j] of this.holders(gi, gj)) {
      c.heights[j * n1 + i] = height;
      c.heightVersion++;
    }
  }

  /**
   * Calculates the surface normal at a global vertex (gi, gj) by sampling heights
   * from adjacent vertices across chunk borders.
   * @param gi The global X vertex index.
   * @param gj The global Z vertex index.
   * @param out An external vec3 object to store the result.
   * @returns The normalized surface normal vector.
   */
  vertexNormal(gi: number, gj: number, out = vec3.create()): vec3 {
    const s = this.settings.size / this.settings.resolution;
    const h = this.vertexHeight(gi, gj) ?? 0;
    const l = this.vertexHeight(gi - 1, gj) ?? h, r = this.vertexHeight(gi + 1, gj) ?? h;
    const d = this.vertexHeight(gi, gj - 1) ?? h, u = this.vertexHeight(gi, gj + 1) ?? h;
    vec3.set(out, l - r, 2 * s, d - u);
    return vec3.normalize(out, out);
  }

  /**
   * Determines the height of a border vertex belonging to chunk 'c' that is also held by another chunk.
   * @param c The chunk whose border vertex is being checked.
   * @param i The local X index of the vertex.
   * @param j The local Z index of the vertex.
   * @returns The height of the shared vertex, or undefined if no other chunk holds it.
   */
  private sharedHeight(c: TerrainChunkData, i: number, j: number): number | undefined {
    const n = this.settings.resolution;
    for (const [o, oi, oj] of this.holders(c.cx * n + i, c.cz * n + j)) {
      if (o !== c) return o.heights[oj * (n + 1) + oi];
    }
    return undefined;
  }
}