import type * as Rapier2D from '@dimforge/rapier2d-compat';
import { ColliderShape } from '../physics-backend';

type R = typeof Rapier2D;

/**
 * Colliders of the 3D shape list as 2D ones, cut by the XY plane:
 * a sphere is a circle, a box a rectangle, a cylinder (along Y) a rectangle
 * as tall as it, hulls and meshes keep their x, y.
 */
export class PlaneShapes {
  static desc(R: R, shape: ColliderShape): Rapier2D.ColliderDesc {
    const { ColliderDesc } = R;
    switch (shape.type) {
      case 'sphere': return ColliderDesc.ball(shape.radius);
      case 'box': return ColliderDesc.cuboid(shape.halfExtents[0], shape.halfExtents[1]);
      case 'capsule': return ColliderDesc.capsule(shape.halfHeight, shape.radius);
      case 'cylinder': return ColliderDesc.cuboid(shape.radius, shape.halfHeight);
      case 'convexHull': {
        const desc = ColliderDesc.convexHull(PlaneShapes.flatten(shape.points));
        if (!desc) throw new Error('Physics 2D: the convex hull points are degenerate');
        return desc;
      }
      case 'trimesh': return ColliderDesc.trimesh(PlaneShapes.flatten(shape.vertices), new Uint32Array(shape.indices));
      case 'heightfield': {
        // The row through the middle of the grid along z: the ground's profile seen from the front.
        const { rows, cols, heights } = shape;
        const j = Math.floor(rows / 2);
        const line = new Float32Array(cols + 1);
        for (let i = 0; i <= cols; i++) line[i] = heights[j * (cols + 1) + i];
        return ColliderDesc.heightfield(line, { x: shape.size[0], y: 1 });
      }
    }
  }

  /** x, y, z points as x, y points. */
  static flatten(points: ArrayLike<number>): Float32Array {
    const out = new Float32Array((points.length / 3) * 2);
    for (let i = 0, o = 0; i < points.length; i += 3, o += 2) {
      out[o] = points[i];
      out[o + 1] = points[i + 1];
    }
    return out;
  }
}
