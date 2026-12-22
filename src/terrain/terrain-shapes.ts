// Shaping tools beyond the basic brushes: a straight ramp between two points,
// terraces cut into a slope, and stamps (a hill, a crater, a plateau, a
// volcano) in one go. Like terrain-brush.ts they work in terrain space on the
// grid's global vertices and return the vertices they changed; the
// TerrainBehaviour has world-space versions (rampAt, terraceAt, stampAt).
import { BrushSettings, VertexRect, TerrainBrush } from './terrain-brush';
import { TerrainGrid } from './terrain-data';
import { Smooth } from '../core/smooth';

/**
 * Terraces, stamps and ramps.
 * Provides static methods for applying complex, non-brush-based modifications
 * to a terrain grid, such as creating terraces, applying predefined shapes (stamps),
 * or laying down straight ramps between two points.
 */
export class TerrainShaping {
  /**
   * Calculates the terraced height for a given height `h`.
   * This creates flat steps separated by `step` metres, with short, steep risers between.
   * @param h The current height.
   * @param step The distance between flat steps.
   * @returns The calculated terraced height.
   */
  static terraceHeight(h: number, step: number): number {
    const q = h / step, base = Math.floor(q);
    return (base + Smooth.step(0.38, 0.62, q - base)) * step;
  }

  /**
   * Applies a terrace modification to the terrain at a specific point.
   * Heights move towards flat steps `step` metres apart, modulated by `strength` and falloff.
   * @param grid The terrain grid to modify.
   * @param x The center x coordinate in terrain space.
   * @param z The center z coordinate in terrain space.
   * @param brush Settings defining the brush characteristics (radius, hardness, strength).
   * @param dt The time delta for the simulation step.
   * @param step The spacing between the flat terrace steps.
   * @returns A VertexRect describing the affected area, or null if no changes were made.
   */
  static terrace(grid: TerrainGrid, x: number, z: number, brush: BrushSettings, dt: number, step: number): VertexRect | null {
    const r = Math.max(brush.radius, 0.5);
    const { s, i0, i1, j0, j1 } = TerrainShaping.around(grid, x, z, r);
    let changed = false;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const h = grid.vertexHeight(i, j);
        if (h === undefined) continue;
        const f = TerrainBrush.falloff(Math.hypot(i * s - x, j * s - z) / r, brush.hardness);
        if (f <= 0) continue;
        const pull = 1 - Math.pow(1 - Math.min(brush.strength, 1), dt * 10 * f);
        const next = h + (TerrainShaping.terraceHeight(h, step) - h) * pull;
        if (next !== h) { grid.setVertexHeight(i, j, next); changed = true; }
      }
    }
    if (!changed) return null;
    const rect = { i0, j0, i1, j1 };
    TerrainBrush.touchAround(grid, rect);
    return rect;
  }

  /**
   * Calculates the normalized height profile for a given stamp shape at a normalized distance `t`.
   * @param shape The type of stamp ('hill', 'crater', 'plateau', 'volcano').
   * @param t The normalized distance from the center (0 at center, 1 at edge).
   * @returns The height multiplier (0 to 1).
   */
  static stampProfile(shape: StampShape, t: number): number {
    if (t >= 1) return 0;
    switch (shape) {
      case 'hill': return 0.5 + 0.5 * Math.cos(Math.PI * t);
      case 'plateau': return 1 - Smooth.step(0.5, 1, t);
      case 'crater': {
        const bowl = -0.6 * (1 - Smooth.step(0, 0.72, t));
        const rim = 0.4 * Math.exp(-(((t - 0.72) / 0.13) ** 2));
        return (bowl + rim) * (1 - Smooth.step(0.85, 1, t));
      }
      case 'volcano': {
        const cone = Math.pow(1 - t, 1.4);
        const caldera = 0.45 * (1 - Smooth.step(0, 0.22, t));
        return (cone - caldera) * (1 - Smooth.step(0.9, 1, t));
      }
    }
  }

  /**
   * Adds a stamp modification to the terrain at a specific location.
   * @param grid The terrain grid to modify.
   * @param shape The shape profile to use ('hill', 'crater', etc.).
   * @param x The center x coordinate in terrain space.
   * @param z The center z coordinate in terrain space.
   * @param radius The radius of the stamp effect.
   * @param height The height change applied (positive for raising, negative for digging).
   * @returns A VertexRect describing the affected area, or null if no changes were made.
   */
  static stamp(grid: TerrainGrid, shape: StampShape, x: number, z: number, radius: number, height: number): VertexRect | null {
    const r = Math.max(radius, 0.5);
    const { s, i0, i1, j0, j1 } = TerrainShaping.around(grid, x, z, r);
    let changed = false;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const h = grid.vertexHeight(i, j);
        if (h === undefined) continue;
        const d = TerrainShaping.stampProfile(shape, Math.hypot(i * s - x, j * s - z) / r) * height;
        if (d !== 0) { grid.setVertexHeight(i, j, h + d); changed = true; }
      }
    }
    if (!changed) return null;
    const rect = { i0, j0, i1, j1 };
    TerrainBrush.touchAround(grid, rect);
    return rect;
  }

  /**
   * Lays a straight ramp between two points in terrain space.
   * Vertices near the segment are pulled towards the height profile defined by the two endpoints.
   * @param grid The terrain grid to modify.
   * @param a The starting point of the ramp.
   * @param b The ending point of the ramp.
   * @param width The effective width of the ramp brush.
   * @param hardness Controls how sharply the effect falls off towards the edges.
   * @returns A VertexRect describing the affected area, or null if no changes were made.
   */
  static ramp(grid: TerrainGrid, a: RampEnd, b: RampEnd, width: number, hardness: number): VertexRect | null {
    const s = grid.settings.size / grid.settings.resolution;
    const r = Math.max(width, s * 0.5);
    const i0 = Math.ceil((Math.min(a.x, b.x) - r) / s), i1 = Math.floor((Math.max(a.x, b.x) + r) / s);
    const j0 = Math.ceil((Math.min(a.z, b.z) - r) / s), j1 = Math.floor((Math.max(a.z, b.z) + r) / s);
    const dx = b.x - a.x, dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    let changed = false;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const h = grid.vertexHeight(i, j);
        if (h === undefined) continue;
        const x = i * s, z = j * s;
        const t = len2 > 0 ? Math.min(Math.max(((x - a.x) * dx + (z - a.z) * dz) / len2, 0), 1) : 0;
        const f = TerrainBrush.falloff(Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)) / r, hardness);
        if (f <= 0) continue;
        const next = h + (a.h + (b.h - a.h) * t - h) * f;
        if (next !== h) { grid.setVertexHeight(i, j, next); changed = true; }
      }
    }
    if (!changed) return null;
    const rect = { i0, j0, i1, j1 };
    TerrainBrush.touchAround(grid, rect);
    return rect;
  }

  /**
   * The vertices within `r` of terrain-space (x, z), clipped to nothing when empty.
   * @param grid The terrain grid context.
   * @param x The center x coordinate in terrain space.
   * @param z The center z coordinate in terrain space.
   * @param r The radius of the area to check.
   * @returns An object containing the bounding box coordinates (s, i0, i1, j0, j1) in grid indices.
   */
  private static around(grid: TerrainGrid, x: number, z: number, r: number): VertexRect & { s: number } {
    const s = grid.settings.size / grid.settings.resolution;
    return { s, i0: Math.ceil((x - r) / s), i1: Math.floor((x + r) / s), j0: Math.ceil((z - r) / s), j1: Math.floor((z + r) / s) };
  }
}

// ---- Terraces ----

// ---- Stamps ----

/** Defines the shape profile for terrain stamping. */
export type StampShape = 'hill' | 'crater' | 'plateau' | 'volcano';

// ---- Ramps ----

/**
 * A point in terrain space, defined by its coordinates and height.
 * @interface RampEnd
 * @property {number} x The x coordinate.
 * @property {number} z The z coordinate.
 * @property {number} h The height at that point.
 */
export interface RampEnd { x: number; z: number; h: number }