import { vec2, vec3 } from 'gl-matrix';
import { MeshData } from '../core/mesh';
import { ShapeFill } from './shape-fill';
import { Point2, ShapePath } from './shape-path';

/** How a sprite shape's mesh is made from its outline. */
export interface SpriteShapeLook {
  /** The last point joins the first: the inside is filled. */
  closed: boolean;
  /** Fill the inside (closed shapes). */
  fill: boolean;
  /** World units one repeat of the fill image covers. */
  fillScale: number;
  /** The edge strip's width across the outline; 0 = no edge. */
  edgeWidth: number;
  /** World units one repeat of the edge image covers along the outline. */
  edgeLength: number;
}

const FILL_NORMAL: vec3 = [0, 0, 1];
/** Edge vertices face away: the sprite shader reads the edge image for them. */
const EDGE_NORMAL: vec3 = [0, 0, -1];

/**
 * The mesh of a sprite shape: the inside filled with a repeating image, and a
 * strip along the outline with the edge image (its top on the outside, or
 * above an open line drawn left to right).
 */
export class SpriteShapeMesh {
  static build(outline: readonly Point2[], look: SpriteShapeLook): MeshData {
    const vertices: vec3[] = [], normals: vec3[] = [], uvs: vec2[] = [], indices: number[] = [];
    const path = SpriteShapeMesh.oriented(outline, look.closed);
    if (look.closed && look.fill && path.length >= 3) {
      const scale = look.fillScale > 0 ? look.fillScale : 1;
      for (const p of path) {
        vertices.push([p[0], p[1], 0]);
        normals.push(FILL_NORMAL);
        // Images are stored top row first: v grows downwards.
        uvs.push([p[0] / scale, -p[1] / scale]);
      }
      indices.push(...ShapeFill.triangulate(path));
    }
    if (look.edgeWidth > 0) SpriteShapeMesh.strip(path, look.closed, look.edgeWidth, look.edgeLength, vertices, normals, uvs, indices);
    const mesh = new MeshData(vertices, normals, uvs, indices);
    mesh.providedNormals = true;
    return mesh;
  }

  /** A collider's triangles: the inside of a closed shape, or a strip along an open one. */
  static collider(outline: readonly Point2[], closed: boolean, width: number): { vertices: number[]; indices: number[] } {
    const path = SpriteShapeMesh.oriented(outline, closed);
    const vertices: vec3[] = [], indices: number[] = [];
    if (closed && path.length >= 3) {
      for (const p of path) vertices.push([p[0], p[1], 0]);
      indices.push(...ShapeFill.triangulate(path));
    } else {
      SpriteShapeMesh.strip(path, false, Math.max(width, 0.1), 1, vertices, [], [], indices);
    }
    return { vertices: vertices.flatMap((v) => [v[0], v[1], v[2]]), indices };
  }

  /** The outline without repeats, anticlockwise when closed. */
  private static oriented(outline: readonly Point2[], closed: boolean): Point2[] {
    const path = ShapePath.distinct(outline, closed);
    return closed && ShapePath.area(path) < 0 ? path.reverse() : path;
  }

  private static strip(path: Point2[], closed: boolean, width: number, length: number,
    vertices: vec3[], normals: vec3[], uvs: vec2[], indices: number[]): void {
    const n = path.length;
    if (n < 2) return;
    const count = closed ? n + 1 : n;
    const at = (i: number) => path[i % n];
    // The outside: right of an anticlockwise loop, left (up) of a line drawn left to right.
    const side = closed ? -1 : 1;
    const repeat = length > 0 ? length : width;
    let travelled = 0;
    for (let i = 0; i < count; i++) {
      const p = at(i);
      if (i > 0) travelled += Math.hypot(p[0] - at(i - 1)[0], p[1] - at(i - 1)[1]);
      const [nx, ny] = SpriteShapeMesh.miter(path, i % n, closed);
      const ox = nx * side * width / 2, oy = ny * side * width / 2;
      const base = vertices.length, u = travelled / repeat;
      vertices.push([p[0] + ox, p[1] + oy, 0], [p[0] - ox, p[1] - oy, 0]);
      normals.push(EDGE_NORMAL, EDGE_NORMAL);
      uvs.push([u, 0], [u, 1]);
      if (i > 0) indices.push(base - 2, base, base - 1, base - 1, base, base + 1);
    }
  }

  /** The left normal at a point, between its two segments (longer in sharp turns, up to twice). */
  private static miter(path: Point2[], i: number, closed: boolean): Point2 {
    const n = path.length;
    const prev = i > 0 ? path[i - 1] : closed ? path[n - 1] : null;
    const next = i < n - 1 ? path[i + 1] : closed ? path[0] : null;
    const p = path[i];
    const left = (a: Point2, b: Point2): Point2 => {
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
      return [-dy / len, dx / len];
    };
    const n1 = prev ? left(prev, p) : null, n2 = next ? left(p, next) : null;
    if (!n1) return n2!;
    if (!n2) return n1;
    const mx = n1[0] + n2[0], my = n1[1] + n2[1], len = Math.hypot(mx, my);
    if (len < 1e-6) return n2;
    const m: Point2 = [mx / len, my / len];
    const k = Math.min(2, 1 / Math.max(0.5, m[0] * n2[0] + m[1] * n2[1]));
    return [m[0] * k, m[1] * k];
  }
}
