// One look of a plant: a mesh per level of detail, all drawn with one material.
import { MeshData } from '../../core/mesh';
import { Culling } from '../../core/render/culling';
import { InstancedMeshRendererBehaviour } from '../../behaviours/renderer/instanced-mesh-renderer-behaviour';

/** What the plants of one look are drawn with. */
export interface PlantGroup {
  /** The same for the same look: plants of a chunk built later join the others'. */
  readonly key: string;
  /** Meshes from the nearest level of detail to the farthest. */
  readonly levels: readonly MeshData[];
  /** The distances (m) where each next level starts. */
  readonly distances: readonly number[];
  /** Its own say on casting shadows. */
  readonly shadows: boolean;
  /** Dresses a renderer with the look (material, wind, cut-out…); the mesh is set already. */
  dress(renderer: InstancedMeshRendererBehaviour): void;
}

/** Levels of detail and reach of a look. */
export class PlantGroups {
  /**
   * The level of detail at a distance.
   * @param g The look.
   * @param distance From the camera (m).
   * @param coarser Levels to add (shadows can do with less).
   */
  static levelAt(g: PlantGroup, distance: number, coarser = 0): number {
    let level = 0;
    while (level < g.distances.length && level + 1 < g.levels.length && distance >= g.distances[level]) level++;
    return Math.min(level + coarser, g.levels.length - 1);
  }

  /** How far from its foot the look's meshes reach, at scale 1 (m). */
  static reach(g: PlantGroup): number {
    let reach = 0;
    for (const mesh of g.levels) {
      const s = Culling.localSphere(mesh);
      if (s) reach = Math.max(reach, Math.hypot(s.center[0], s.center[1], s.center[2]) + s.radius);
    }
    return reach;
  }
}
