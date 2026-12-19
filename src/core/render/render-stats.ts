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

  /** Starts a frame. */
  reset(): void {
    this.counts = new Map();
  }

  /** Counts a view's entities, each with its kind or all as `group`. */
  addEntities(entities: readonly SceneEntity[], group?: string): void {
    for (const e of entities) {
      const r = e.getBehaviour(RendererBehaviour);
      if (r && !r.isEmpty) this.add(group ?? r.statsGroup, 1, r.trianglesDrawn);
    }
  }

  /** Counts draws of a kind. */
  add(group: string, draws: number, triangles: number): void {
    if (!draws) return;
    const c = this.counts.get(group);
    if (!c) this.counts.set(group, { draws, triangles });
    else {
      c.draws += draws;
      c.triangles += triangles;
    }
  }

  /** Each kind's count, the most triangles first. */
  get groups(): (DrawCount & { name: string })[] {
    return [...this.counts].map(([name, c]) => ({ name, ...c })).sort((a, b) => b.triangles - a.triangles);
  }

  /** All of them together. */
  get total(): DrawCount {
    const total = { draws: 0, triangles: 0 };
    for (const c of this.counts.values()) {
      total.draws += c.draws;
      total.triangles += c.triangles;
    }
    return total;
  }
}
