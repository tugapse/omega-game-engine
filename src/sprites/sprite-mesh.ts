import { vec2, vec3 } from 'gl-matrix';
import { MeshData } from '../core/mesh';

/**
 * A quad in the XY plane facing +Z, `width` × `height` world units, placed so
 * the pivot (0..1 from the bottom left) is at the origin. Uvs go from (0, 0)
 * at the top left to (1, 1) at the bottom right, as images are stored.
 */
export class SpriteMesh extends MeshData {
  constructor(width = 1, height = 1, pivot: readonly [number, number] = [0.5, 0.5]) {
    const x0 = -pivot[0] * width, x1 = x0 + width;
    const y0 = -pivot[1] * height, y1 = y0 + height;
    const vertices: vec3[] = [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]];
    const normal: vec3 = [0, 0, 1];
    const uvs: vec2[] = [[0, 1], [1, 1], [1, 0], [0, 0]];
    super(vertices, [normal, normal, normal, normal], uvs, [0, 1, 2, 0, 2, 3]);
  }
}
