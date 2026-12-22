/**
 * @fileoverview Provides statistics tracking for rendering operations within a frame.
 * This class aggregates draw calls and triangle counts categorized by rendering group
 * or shadow map type, allowing for performance bottleneck identification.
 */
// What a frame draws, by kind: which part of a scene to look at when it is slow.
import { RendererBehaviour } from '../../behaviours/renderer/renderer-behaviour';
import { SceneEntity } from '../../entities/entity';

/** Draw calls and triangles of one kind. */
export interface DrawCount {
  draws: number;
  triangles: number;
}

/** The last frame's draws: by the renderers' `statsGroup`, and the shadow maps' as `shadows`. */
export class RenderStats {
  private counts = new Map<string, DrawCount>();

  /**
   * Starts a frame, resetting all accumulated statistics.
   * @returns {void}
   */
  reset(): void {
    this.counts = new Map();
  }

  /**
   * Counts entities within a view, aggregating their rendering statistics.
   * @param entities The array of scene entities to process.
   * @param group An optional string to categorize the entities (e.g., a specific renderer group).
   * @returns {void}
   */
  addEntities(entities: readonly SceneEntity[], group?: string): void {
    for (const e of entities) {
      const r = e.getBehaviour(RendererBehaviour);
      if (r && !r.isEmpty) this.add(group ?? r.statsGroup, 1, r.trianglesDrawn);
    }
  }

  /**
   * Counts draws for a specific rendering group.
   * @param group The identifier for the rendering group.
   * @param draws The number of draw calls made for this group.
   * @param triangles The total number of triangles drawn for this group.
   * @returns {void}
   */
  add(group: string, draws: number, triangles: number): void {
    if (!draws) return;
    const c = this.counts.get(group);
    if (!c) this.counts.set(group, { draws, triangles });
    else {
      c.draws += draws;
      c.triangles += triangles;
    }
  }

  /**
   * Retrieves all recorded statistics, sorted by the number of triangles drawn in descending order.
   * @returns {Array<{name: string, draws: number, triangles: number}>} An array of DrawCount objects augmented with a name.
   */
  get groups(): (DrawCount & { name: string })[] {
    return [...this.counts].map(([name, c]) => ({ name, ...c })).sort((a, b) => b.triangles - a.triangles);
  }

  /**
   * Calculates the total draw calls and total triangles across all recorded groups.
   * @returns {DrawCount} An object containing the total draws and total triangles.
   */
  get total(): DrawCount {
    const total = { draws: 0, triangles: 0 };
    for (const c of this.counts.values()) {
      total.draws += c.draws;
      total.triangles += c.triangles;
    }
    return total;
  }
}