import { Point2, ShapePath } from './shape-path';

/** Fills a closed outline with triangles (ear clipping). */
export class ShapeFill {
  /**
   * Triangles covering a simple polygon, as indices into its points, all
   * anticlockwise. A polygon that crosses itself is filled as far as it goes.
   */
  static triangulate(points: readonly Point2[]): number[] {
    const n = points.length;
    if (n < 3) return [];
    const ring = [...Array(n).keys()];
    if (ShapePath.area(points) < 0) ring.reverse();
    const out: number[] = [];
    let guard = 0;
    while (ring.length > 3 && guard++ < n * n) {
      let clipped = false;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], c = ring[(i + 1) % ring.length];
        if (!ShapeFill.isEar(points, ring, a, b, c)) continue;
        out.push(a, b, c);
        ring.splice(i, 1);
        clipped = true;
        break;
      }
      if (!clipped) break;
    }
    if (ring.length === 3 && ShapeFill.cross(points[ring[0]], points[ring[1]], points[ring[2]]) > 0) out.push(ring[0], ring[1], ring[2]);
    return out;
  }

  private static isEar(points: readonly Point2[], ring: number[], a: number, b: number, c: number): boolean {
    const pa = points[a], pb = points[b], pc = points[c];
    if (ShapeFill.cross(pa, pb, pc) <= 1e-12) return false;
    for (const k of ring) {
      if (k === a || k === b || k === c) continue;
      if (ShapeFill.inside(points[k], pa, pb, pc)) return false;
    }
    return true;
  }

  private static cross(a: Point2, b: Point2, c: Point2): number {
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  }

  private static inside(p: Point2, a: Point2, b: Point2, c: Point2): boolean {
    return ShapeFill.cross(a, b, p) >= 0 && ShapeFill.cross(b, c, p) >= 0 && ShapeFill.cross(c, a, p) >= 0;
  }
}
