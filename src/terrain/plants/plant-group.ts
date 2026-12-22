// One look of a plant: a mesh per level of detail, all drawn with one material.
import { MeshData } from '../../core/mesh';
import { Culling } from '../../core/render/culling';
import { InstancedMeshRendererBehaviour } from '../../behaviours/renderer/instanced-mesh-renderer-behaviour';

/**
 * Defines the properties for a single plant look, which consists of multiple levels of detail (LODs)
 * and associated rendering parameters.
 */
export interface PlantGroup {
  /** The same for the same look: plants of a chunk built later join the others'. */
  readonly key: string;
  /** Meshes from the nearest level of detail to the farthest. */
  readonly levels: readonly MeshData[];
  /** The distances (m) where each next level starts. */
  readonly distances: readonly number[];
  /** Its own say on casting shadows. */
  readonly shadows: boolean;
  /** The last level stands in for the plant from `start` on (m); both are drawn, dissolving, until `end`. */
  readonly impostor?: { start: number; end: number } | null;
  /** Dresses a renderer with the look at a level of detail (material, wind, cut-out...); the mesh is set already. */
  dress(renderer: InstancedMeshRendererBehaviour, level: number): void;
}

/**
 * Provides static utility methods for calculating rendering parameters based on plant look definitions.
 * This class manages the logic for selecting the correct LOD based on distance and impostor visibility.
 */
export class PlantGroups {
  /**
   * Determines the list of LOD levels to be rendered for plants within a specified range,
   * accounting for the impostor transition.
   * @param g The plant look definition.
   * @param near The nearest distance (m) for the range.
   * @param far The farthest distance (m) for the range.
   * @param out An array where the resulting level indices will be written.
   * @returns The array of selected level indices.
   */
  static levels(g: PlantGroup, near: number, far: number, out: number[]): number[] {
    out.length = 0;
    const o = g.impostor;
    if (!o || near < o.end) out.push(PlantGroups.levelAt(g, near));
    if (o && far > o.start) out.push(g.levels.length - 1);
    return out;
  }

  /**
   * Determines the appropriate LOD level for shadow rendering, respecting the impostor range.
   * @param g The plant look definition.
   * @param distance The distance from the camera (m).
   * @param coarser Additional levels to add for shadow calculations.
   * @returns The index of the selected LOD level.
   */
  static shadowLevel(g: PlantGroup, distance: number, coarser: number): number {
    return g.impostor && distance >= g.impostor.start ? g.levels.length - 1 : PlantGroups.levelAt(g, distance, coarser);
  }

  /**
   * Calculates the appropriate LOD level based on the camera distance, excluding impostor logic.
   * @param g The plant look definition.
   * @param distance The distance from the camera (m).
   * @param coarser Additional levels to add (shadows can do with less).
   * @returns The index of the selected LOD level.
   */
  static levelAt(g: PlantGroup, distance: number, coarser = 0): number {
    const last = g.levels.length - (g.impostor ? 2 : 1);
    let level = 0;
    while (level < last && distance >= g.distances[level]) level++;
    return Math.min(level + coarser, last);
  }

  /**
   * Calculates the maximum reach of the plant look from its base, assuming a scale of 1.
   * @param g The plant look definition.
   * @returns The maximum reach distance in meters.
   */
  static reach(g: PlantGroup): number {
    let reach = 0;
    for (const mesh of g.levels) {
      const s = Culling.localSphere(mesh);
      if (s) reach = Math.max(reach, Math.hypot(s.center[0], s.center[1], s.center[2]) + s.radius);
    }
    return reach;
  }
}