import { ColliderBehaviour } from '../physics/collider-behaviour';
import { PROP_VERTEX_FLOATS } from './prop-bin-reader';
import type { PropBinHeader } from './prop-bin-reader';

/** The collision of a baked prop, in the prop's own units. */
export class PropHull {
  /**
   * The collider of a prop, by its header's kind.
   * @param header The prop's header.
   * @param vertices The interleaved vertices of its simplest mesh, for the kinds that follow the shape.
   * @returns The collider, or null for a prop that does not collide.
   */
  static collider({ collision, footprint: { height, trunk } }: Pick<PropBinHeader, 'collision' | 'footprint'>, vertices: Float32Array | null): ColliderBehaviour | null {
    const { kind } = collision, radius = collision.radius || (kind === 'trunk' ? trunk : 0);
    if (kind === 'hull') return vertices?.length ? new ColliderBehaviour({ type: 'convexHull', points: PropHull.points(vertices) }) : null;
    if (kind === 'none' || radius <= 0) return null;
    const collider = new ColliderBehaviour(kind === 'sphere' ? { type: 'sphere', radius } : { type: 'cylinder', halfHeight: height / 2, radius });
    collider.offset = [0, kind === 'sphere' ? Math.max(radius, height / 2) : height / 2, 0];
    return collider;
  }

  /** The different places of interleaved vertices, x, y, z after each other. */
  static points(vertices: Float32Array): number[] {
    const seen = new Set<string>(), out: number[] = [];
    for (let o = 0; o + 2 < vertices.length; o += PROP_VERTEX_FLOATS) {
      const p = [vertices[o], vertices[o + 1], vertices[o + 2]].map((v) => +v.toFixed(3)), key = p.join();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(...p);
    }
    return out;
  }
}
