// The terrain brush: sculpting the heights and painting the layers, in the
// terrain's own space, across chunk borders. Pure functions on a TerrainGrid
// (no WebGL), so they are tested in Node, and games can change the ground
// with them too. TerrainHistory undoes and redoes whole strokes.
import { MAX_TERRAIN_LAYERS, TerrainChunkData, TerrainGrid } from './terrain-data';
import { Noise2D } from './terrain-noise';
import { PLANT_CHANNELS, PLANTS_NEUTRAL } from './plant-channels';

/**
 * Defines the types of sculpting tools available for terrain modification.
 */
export type SculptTool = 'raise' | 'lower' | 'smooth' | 'flatten' | 'noise';

/**
 * Configuration settings for the terrain brush.
 */
export interface BrushSettings {
  /** Radius (m). */
  radius: number;
  /** Strength: metres a second for raise, lower and noise; how fast it pulls for smooth, flatten and paint (0 to 1). */
  strength: number;
  /** 0 a soft edge to 1 a hard one. */
  hardness: number;
}

/**
 * Default settings for the terrain brush.
 */
export const DEFAULT_BRUSH: BrushSettings = { radius: 12, strength: 0.6, hardness: 0.3 };

/** The brush's strokes: sculpting, painting layers and plants, and holes. */
export class TerrainBrush {
  /**
   * Calculates the brush's weight (0 to 1) at a normalized distance `t` relative to the brush radius,
   * considering the specified hardness.
   * @param t The normalized distance (distance / radius).
   * @param hardness The hardness factor (0 to 1).
   * @returns The falloff weight.
   */
  static falloff(t: number, hardness: number): number {
    if (t >= 1) return 0;
    const edge = Math.min(Math.max(hardness, 0), 0.99);
    if (t <= edge) return 1;
    const k = (t - edge) / (1 - edge);
    return 0.5 + 0.5 * Math.cos(k * Math.PI);
  }

  /**
   * One step of a sculpting tool at terrain-space (x, z) over `dt` seconds.
   * `target` is the height `flatten` pulls to. Returns the vertices changed, or null if none changed.
   * @param grid The terrain grid to modify.
   * @param tool The sculpting tool to use ('raise', 'lower', 'smooth', 'flatten', 'noise').
   * @param x The global X coordinate of the brush center.
   * @param z The global Z coordinate of the brush center.
   * @param brush The brush settings.
   * @param dt The time step duration.
   * @param target The target height for flattening (defaults to 0).
   * @returns A VertexRect describing the changed area, or null.
   */
  static sculpt(grid: TerrainGrid, tool: SculptTool, x: number, z: number, brush: BrushSettings, dt: number, target = 0): VertexRect | null {
    const n = grid.settings.resolution;
    const s = grid.settings.size / n;
    const r = Math.max(brush.radius, s * 0.5);
    const i0 = Math.ceil((x - r) / s), i1 = Math.floor((x + r) / s);
    const j0 = Math.ceil((z - r) / s), j1 = Math.floor((z + r) / s);
    if (i1 < i0 || j1 < j0) return null;
    // Read every height first, so smoothing does not feed on its own writes.
    const w = i1 - i0 + 1;
    const old = new Float32Array(w * (j1 - j0 + 1));
    const has = new Uint8Array(old.length);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const h = grid.vertexHeight(i, j);
      if (h !== undefined) { old[(j - j0) * w + (i - i0)] = h; has[(j - j0) * w + (i - i0)] = 1; }
    }
    let changed = false;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = (j - j0) * w + (i - i0);
        if (!has[k]) continue;
        const f = TerrainBrush.falloff(Math.hypot(i * s - x, j * s - z) / r, brush.hardness);
        if (f <= 0) continue;
        const h = old[k];
        let next = h;
        const pull = 1 - Math.pow(1 - Math.min(brush.strength, 1), dt * 10 * f);
        switch (tool) {
          case 'raise': next = h + brush.strength * 10 * f * dt; break;
          case 'lower': next = h - brush.strength * 10 * f * dt; break;
          case 'flatten': next = h + (target - h) * pull; break;
          case 'smooth': {
            let sum = 0, count = 0;
            for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
              const v = grid.vertexHeight(i + di, j + dj);
              if (v !== undefined) { sum += v; count++; }
            }
            if (count) next = h + (sum / count - h) * pull;
            break;
          }
          case 'noise': next = h + noise.get(i * s * 0.08, j * s * 0.08) * brush.strength * 10 * f * dt; break;
        }
        if (next !== h) { grid.setVertexHeight(i, j, next); changed = true; }
      }
    }
    if (!changed) return null;
    TerrainBrush.touchAround(grid, { i0, j0, i1, j1 });
    return { i0, j0, i1, j1 };
  }

  /**
   * Marks every chunk within a vertex of a changed area as changed, so the
   * normals along its borders (which read the neighbours) are made again.
   * @param grid The terrain grid.
   * @param rect The rectangle of changed vertices.
   */
  static touchAround(grid: TerrainGrid, rect: VertexRect): void {
    const n = grid.settings.resolution;
    for (const c of grid.all()) {
      const ci0 = c.cx * n, cj0 = c.cz * n;
      if (rect.i1 + 1 < ci0 || rect.i0 - 1 > ci0 + n || rect.j1 + 1 < cj0 || rect.j0 - 1 > cj0 + n) continue;
      c.heightVersion++;
    }
  }

  /**
   * One step of painting layer `layer` at terrain-space (x, z): its painted
   * weight grows towards 1 and the others shrink, so the painting covers the
   * rules more. `erase` fades all painting instead, back to the rules.
   * Returns the chunks changed.
   * @param grid The terrain grid.
   * @param layer The layer index to paint.
   * @param x The global X coordinate of the brush center.
   * @param z The global Z coordinate of the brush center.
   * @param brush The brush settings.
   * @param dt The time step duration.
   * @param erase If true, fades all painting instead of painting the layer.
   * @returns An array of chunks that were modified.
   */
  static paint(grid: TerrainGrid, layer: number, x: number, z: number, brush: BrushSettings, dt: number, erase = false): TerrainChunkData[] {
    const { size, splatResolution: S } = grid.settings;
    const r = brush.radius;
    const changed: TerrainChunkData[] = [];
    const texel = size / S;
    for (const c of grid.all()) {
      const u = x - c.originX, v = z - c.originZ;
      if (u + r < 0 || u - r > size || v + r < 0 || v - r > size) continue;
      const sx0 = Math.max(0, Math.floor((u - r) / texel)), sx1 = Math.min(S - 1, Math.ceil((u + r) / texel));
      const sy0 = Math.max(0, Math.floor((v - r) / texel)), sy1 = Math.min(S - 1, Math.ceil((v + r) / texel));
      let any = false;
      for (let sy = sy0; sy <= sy1; sy++) {
        for (let sx = sx0; sx <= sx1; sx++) {
          const f = TerrainBrush.falloff(Math.hypot((sx + 0.5) * texel - u, (sy + 0.5) * texel - v) / r, brush.hardness);
          if (f <= 0) continue;
          const a = 1 - Math.pow(1 - Math.min(brush.strength, 1), dt * 10 * f);
          if (a <= 0) continue;
          const t = (sy * S + sx) * 4;
          for (let k = 0; k < MAX_TERRAIN_LAYERS; k++) {
            const arr = c.splat[k >> 2];
            const idx = t + (k & 3);
            const w = arr[idx];
            let next: number;
            if (erase) next = Math.floor(w * (1 - a));
            else if (k === layer) next = Math.min(255, Math.ceil(w + (255 - w) * a));
            else next = Math.floor(w * (1 - a));
            if (next !== w) { arr[idx] = next; any = true; }
          }
        }
      }
      if (any) { c.splatVersion++; changed.push(c); }
    }
    return changed;
  }

  /**
   * Writes weights into every splat texel of every chunk from `weightsAt`
   * (terrain-space x, z → 8 weights summing to 1): "apply the rules" bakes the
   * automatic layers this way, so they can be touched up by hand.
   * @param grid The terrain grid.
   * @param weightsAt A function that takes terrain-space coordinates (x, z) and returns the 8 weights as a Float32Array.
   */
  static fillSplat(grid: TerrainGrid, weightsAt: (x: number, z: number, out: Float32Array) => Float32Array): void {
    const { size, splatResolution: S } = grid.settings;
    const texel = size / S;
    const w = new Float32Array(MAX_TERRAIN_LAYERS);
    for (const c of grid.all()) {
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          weightsAt(c.originX + (sx + 0.5) * texel, c.originZ + (sy + 0.5) * texel, w);
          // Bytes that sum to 255 exactly (the rest goes to the biggest weight).
          const t = (sy * S + sx) * 4;
          let total = 0, top = 0;
          for (let k = 0; k < MAX_TERRAIN_LAYERS; k++) {
            const b = Math.round(Math.max(0, w[k]) * 255);
            c.splat[k >> 2][t + (k & 3)] = b;
            total += b;
            if (w[k] > w[top]) top = k;
          }
          const fix = c.splat[top >> 2][t + (top & 3)] + 255 - total;
          c.splat[top >> 2][t + (top & 3)] = Math.min(255, Math.max(0, fix));
        }
      }
      c.splatVersion++;
    }
  }

  /**
   * One step of painting plants (channel 0 trees, 1 grass) at terrain-space
   * (x, z): `draw` moves the mask towards plants everywhere, `erase` towards
   * none and `restore` back to the layers. Returns the chunks changed.
   * @param grid The terrain grid.
   * @param channel The plant channel index (e.g., 0 for trees, 1 for grass).
   * @param x The global X coordinate of the brush center.
   * @param z The global Z coordinate of the brush center.
   * @param brush The brush settings.
   * @param dt The time step duration.
   * @param mode The painting mode ('draw', 'erase', or 'restore').
   * @param kind What to draw: the mark of one of them (PaintedKinds), or 0 for any.
   * @returns An array of chunks that were modified.
   */
  static paintPlants(grid: TerrainGrid, channel: number, x: number, z: number, brush: BrushSettings, dt: number, mode: PlantPaintMode, kind = 0): TerrainChunkData[] {
    const { size, splatResolution: S } = grid.settings;
    const r = brush.radius;
    const target = mode === 'draw' ? 255 : mode === 'erase' ? 0 : PLANTS_NEUTRAL;
    const drawn = mode === 'draw' ? kind : 0;
    const changed: TerrainChunkData[] = [];
    const texel = size / S;
    for (const c of grid.all()) {
      const u = x - c.originX, v = z - c.originZ;
      if (u + r < 0 || u - r > size || v + r < 0 || v - r > size) continue;
      if (!c.plants && mode === 'restore') continue;
      const sx0 = Math.max(0, Math.floor((u - r) / texel)), sx1 = Math.min(S - 1, Math.ceil((u + r) / texel));
      const sy0 = Math.max(0, Math.floor((v - r) / texel)), sy1 = Math.min(S - 1, Math.ceil((v + r) / texel));
      const mask = c.plants ?? new Uint8Array(S * S * PLANT_CHANNELS).fill(PLANTS_NEUTRAL);
      const kinds = c.plantKinds ?? (drawn ? new Uint8Array(mask.length) : null);
      let any = false;
      for (let sy = sy0; sy <= sy1; sy++) {
        for (let sx = sx0; sx <= sx1; sx++) {
          const f = TerrainBrush.falloff(Math.hypot((sx + 0.5) * texel - u, (sy + 0.5) * texel - v) / r, brush.hardness);
          if (f <= 0) continue;
          const a = 1 - Math.pow(1 - Math.min(brush.strength, 1), dt * 10 * f);
          if (a <= 0) continue;
          const idx = (sy * S + sx) * PLANT_CHANNELS + channel;
          if (kinds && kinds[idx] !== drawn) { kinds[idx] = drawn; any = true; }
          const w = mask[idx];
          // Rounded away from where it is, so a weak brush still gets there.
          const step = (target - w) * a;
          const next = step > 0 ? Math.min(target, Math.ceil(w + step)) : Math.max(target, Math.floor(w + step));
          if (next !== w) { mask[idx] = next; any = true; }
        }
      }
      if (!any) continue;
      if (c.plants) {
        if (!mask.some((b) => b !== PLANTS_NEUTRAL)) c.plants = null;
        c.plantsVersion++;
      } else c.setPlants(mask);
      if (kinds) c.setPlantKinds(kinds);
      changed.push(c);
    }
    return changed;
  }

  /**
   * Clears all painting (back to the rules) across all chunks in the grid.
   * @param grid The terrain grid.
   */
  static clearSplat(grid: TerrainGrid): void {
    for (const c of grid.all()) { c.splat[0].fill(0); c.splat[1].fill(0); c.splatVersion++; }
  }

  /**
   * Makes every cell whose centre is within `radius` of terrain-space (x, z) a
   * hole (or ground again with `hole` false). Returns the chunks changed.
   * @param grid The terrain grid.
   * @param x The global X coordinate of the center of the cut.
   * @param z The global Z coordinate of the center of the cut.
   * @param radius The radius of the cut.
   * @param hole If true, creates a hole; if false, fills it back to ground.
   * @returns An array of chunks that were modified.
   */
  static cutHoles(grid: TerrainGrid, x: number, z: number, radius: number, hole = true): TerrainChunkData[] {
    const changed: TerrainChunkData[] = [];
    for (const c of grid.all()) {
      const s = c.spacing, n = c.resolution;
      const i0 = Math.max(0, Math.floor((x - radius - c.originX) / s)), i1 = Math.min(n - 1, Math.ceil((x + radius - c.originX) / s));
      const j0 = Math.max(0, Math.floor((z - radius - c.originZ) / s)), j1 = Math.min(n - 1, Math.ceil((z + radius - c.originZ) / s));
      let any = false;
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const dx = c.originX + (i + 0.5) * s - x, dz = c.originZ + (j + 0.5) * s - z;
          if (dx * dx + dz * dz <= radius * radius && c.setHole(i, j, hole)) any = true;
        }
      }
      if (any) changed.push(c);
    }
    return changed;
  }
}

/**
 * Represents a rectangular area of global vertices (inclusive) that was affected by a stroke.
 */
export interface VertexRect { i0: number; j0: number; i1: number; j1: number }

const noise = new Noise2D(1234);

/**
 * Defines how plant painting should interact with existing plant data.
 */
export type PlantPaintMode = 'draw' | 'erase' | 'restore';

/**
 * Defines what a stroke modifies: heights, splat layers, holes, or painted plants.
 */
export type StrokeKind = 'heights' | 'splat' | 'holes' | 'plants';

/**
 * A structure holding data that can be saved and restored for history tracking.
 * @template T The type of the value being tracked.
 */
export interface HistoryValue<T = unknown> {
  /**
   * Gets a copy of the current value.
   * @param owner Whose history it is (the terrain): after `TerrainBehaviour.takeOver` it is another one.
   */
  get(owner?: unknown): T;
  /** Sets the value to a saved copy. */
  set(value: T, owner?: unknown): void;
}

/**
 * Represents a single step in the terrain history, containing copies of affected chunks and values.
 */
interface Step {
  chunks: Map<TerrainChunkData, ChunkCopy>;
  values: Map<HistoryValue, unknown>;
}

/**
 * A structure used internally to copy the state of a TerrainChunkData for history saving.
 */
interface ChunkCopy { heights?: Float32Array; splat?: [Uint8Array, Uint8Array]; holes?: { mask: Uint8Array | null }; plants?: PlantsCopy }
/** A chunk's painted plants, and which ones. */
interface PlantsCopy { mask: Uint8Array | null; kinds: Uint8Array | null }

/**
 * Manages the undo and redo functionality for terrain modifications.
 * It tracks changes to heights, splat layers, holes, and plants across chunks.
 */
export class TerrainHistory {
  private undoStack: Step[] = [];
  private redoStack: Step[] = [];
  private open: Step | null = null;
  private kind: StrokeKind = 'heights';

  /** Called after each stroke that can be undone: an editor adds it to a history of its own. */
  onRecorded: (() => void) | null = null;

  /**
   * Creates an instance of TerrainHistory.
   * @param limit The maximum number of strokes to keep in the undo stack.
   */
  constructor(public limit = 24) {}

  /**
   * Checks if a stroke is currently in progress.
   * @returns True if a stroke is open, false otherwise.
   */
  get isOpen(): boolean { return this.open !== null; }
  /**
   * Checks if the undo operation is possible.
   * @returns True if there are entries in the undo stack.
   */
  get canUndo(): boolean { return this.undoStack.length > 0; }
  /**
   * Checks if the redo operation is possible.
   * @returns True if there are entries in the redo stack.
   */
  get canRedo(): boolean { return this.redoStack.length > 0; }

  /**
   * Begins tracking a new stroke, setting the kind of change being tracked.
   * @param kind The type of stroke being performed ('heights', 'splat', 'holes', or 'plants').
   */
  begin(kind: StrokeKind): void {
    this.open = { chunks: new Map(), values: new Map() };
    this.kind = kind;
  }

  /**
   * Saves a copy of a chunk's state the first time the stroke touches it.
   * @param chunk The chunk to save the state of.
   */
  save(chunk: TerrainChunkData): void {
    if (!this.open || this.open.chunks.has(chunk)) return;
    this.open.chunks.set(chunk, TerrainHistory.copyOf(chunk, this.kind));
  }

  /**
   * Saves a copy of a specific value the first time the stroke modifies it.
   * @param value The history value object whose state should be saved.
   * @param owner Whose history it is.
   */
  saveValue(value: HistoryValue, owner?: unknown): void {
    if (!this.open || this.open.values.has(value)) return;
    this.open.values.set(value, value.get(owner));
  }

  /**
   * Saves the state of all chunks overlapping a terrain-space circle around (x, z).
   * This should be called before a modification step.
   * @param grid The terrain grid.
   * @param x The center X coordinate.
   * @param z The center Z coordinate.
   * @param radius The radius of the area to save.
   */
  saveAround(grid: TerrainGrid, x: number, z: number, radius: number): void {
    if (!this.open) return;
    const size = grid.settings.size;
    for (const c of grid.all()) {
      if (x + radius + size / grid.settings.resolution < c.originX || x - radius - 1 > c.originX + size) continue;
      if (z + radius + size / grid.settings.resolution < c.originZ || z - radius - 1 > c.originZ + size) continue;
      this.save(c);
    }
  }

  /**
   * Finalizes the current stroke, pushing the recorded state onto the undo stack.
   * If the stroke was empty, nothing is pushed.
   */
  end(): void {
    if (this.open && (this.open.chunks.size || this.open.values.size)) {
      this.undoStack.push(this.open);
      if (this.undoStack.length > this.limit) this.undoStack.shift();
      this.redoStack = [];
      this.open = null;
      this.onRecorded?.();
    }
    this.open = null;
  }

  /**
   * Gives up the current stroke: what it changed goes back, and nothing is recorded.
   * @param grid Optional terrain grid to apply boundary updates to.
   * @param owner Whose history it is.
   */
  cancel(grid?: TerrainGrid, owner?: unknown): void {
    const { open } = this;
    this.open = null;
    if (open) this.swap([open], [], grid, owner);
  }

  /**
   * Undoes the last stroke.
   * @param grid Optional terrain grid to apply boundary updates to.
   * @param owner Whose history it is.
   * @returns True if an undo operation was successful, false otherwise.
   */
  undo(grid?: TerrainGrid, owner?: unknown): boolean { return this.swap(this.undoStack, this.redoStack, grid, owner); }
  /**
   * Redoes the last undone stroke.
   * @param grid Optional terrain grid to apply boundary updates to.
   * @param owner Whose history it is.
   * @returns True if a redo operation was successful, false otherwise.
   */
  redo(grid?: TerrainGrid, owner?: unknown): boolean { return this.swap(this.redoStack, this.undoStack, grid, owner); }

  /**
   * Clears both the undo and redo stacks, resetting the history.
   */
  clear(): void { this.undoStack = []; this.redoStack = []; this.open = null; }

  /**
   * Helper function to swap states between the undo and redo stacks.
   * @param from The stack to pop from (e.g., undoStack).
   * @param to The stack to push onto (e.g., redoStack).
   * @param grid Optional terrain grid for applying boundary updates during swap.
   * @param owner Whose history it is.
   * @returns True if a state was successfully swapped and applied, false otherwise.
   */
  private swap(from: Step[], to: Step[], grid?: TerrainGrid, owner?: unknown): boolean {
    const step = from.pop();
    if (!step) return false;
    const back: Step = { chunks: new Map(), values: new Map() };
    for (const [c, copy] of step.chunks) {
      back.chunks.set(c, {
        heights: copy.heights ? c.heights.slice() : undefined,
        splat: copy.splat ? [c.splat[0].slice(), c.splat[1].slice()] : undefined,
        holes: copy.holes ? { mask: c.holes?.slice() ?? null } : undefined,
        plants: copy.plants ? TerrainHistory.plantsOf(c) : undefined,
      });
      if (copy.plants) { c.setPlants(copy.plants.mask); c.setPlantKinds(copy.plants.kinds); }
      if (copy.holes) c.setHoles(copy.holes.mask);
      if (copy.heights) {
        c.heights.set(copy.heights);
        c.heightVersion++;
        const n = c.resolution;
        if (grid) TerrainBrush.touchAround(grid, { i0: c.cx * n, j0: c.cz * n, i1: c.cx * n + n, j1: c.cz * n + n });
      }
      if (copy.splat) { c.splat[0].set(copy.splat[0]); c.splat[1].set(copy.splat[1]); c.splatVersion++; }
    }
    for (const [value, copy] of step.values) {
      back.values.set(value, value.get(owner));
      value.set(copy, owner);
    }
    to.push(back);
    return true;
  }

  /**
   * Creates a copy of a TerrainChunkData based on the kind of stroke being tracked.
   * @param c The chunk to copy.
   * @param kind The type of stroke ('heights', 'splat', 'holes', or 'plants').
   * @returns A ChunkCopy object containing the necessary state slices.
   */
  private static copyOf(c: TerrainChunkData, kind: StrokeKind): ChunkCopy {
    if (kind === 'holes') return { holes: { mask: c.holes?.slice() ?? null } };
    if (kind === 'plants') return { plants: TerrainHistory.plantsOf(c) };
    return kind === 'heights' ? { heights: c.heights.slice() } : { splat: [c.splat[0].slice(), c.splat[1].slice()] };
  }

  private static plantsOf(c: TerrainChunkData): PlantsCopy {
    return { mask: c.plants?.slice() ?? null, kinds: c.plantKinds?.slice() ?? null };
  }
}
