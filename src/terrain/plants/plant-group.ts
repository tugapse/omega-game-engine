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
  /** The last level stands in for the plant from `start` on (m); both are drawn, dissolving, until `end`. */
  readonly impostor?: { start: number; end: number } | null;
  /** Dresses a renderer with the look at a level of detail (material, wind, cut-out…); the mesh is set already. */
  dress(renderer: InstancedMeshRendererBehaviour, level: number): void;
}

/** Levels of detail and reach of a look. */
export class PlantGroups {
  /**
   * The levels drawn for plants between two distances: usually one, and two
   * where some of them are dissolving into their impostor.
   * @param g The look.
   * @param near To the nearest of them (m).
   * @param far To the farthest (m).
   * @param out Where to write them.
   */
  static levels(g: PlantGroup, near: number, far: number, out: number[]): number[] {
    out.length = 0;
    const o = g.impostor;
    if (!o || near < o.end) out.push(PlantGroups.levelAt(g, near));
    if (o && far > o.start) out.push(g.levels.length - 1);
    return out;
  }

  /**
   * The mesh for the shadows at a distance: the impostor only where it is seen too.
   * @param g The look.
   * @param distance From the camera (m).
   * @param coarser Levels to add.
   */
  static shadowLevel(g: PlantGroup, distance: number, coarser: number): number {
    return g.impostor && distance >= g.impostor.start ? g.levels.length - 1 : PlantGroups.levelAt(g, distance, coarser);
  }

  /**
   * The level of detail at a distance, without the impostor.
   * @param g The look.
   * @param distance From the camera (m).
   * @param coarser Levels to add (shadows can do with less).
   */
  static levelAt(g: PlantGroup, distance: number, coarser = 0): number {
    const last = g.levels.length - (g.impostor ? 2 : 1);
    let level = 0;
    while (level < last && distance >= g.distances[level]) level++;
    return Math.min(level + coarser, last);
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
