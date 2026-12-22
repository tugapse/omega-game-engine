/** A point in the XY plane. */
export type Point2 = [number, number];

/** The outline of a sprite shape: its points as they are, or a curve through them. */
export class ShapePath {
  /**
   * The outline through the points.
   * @param points The shape's points, in order.
   * @param closed The last point joins the first.
   * @param smooth A Catmull-Rom curve through the points instead of straight lines.
   * @param steps Segments of the curve between two points.
   */
  static outline(points: readonly Point2[], closed: boolean, smooth: boolean, steps = 8): Point2[] {
    const clean = ShapePath.distinct(points, closed);
    if (!smooth || clean.length < 3) return clean.map((p) => [p[0], p[1]]);
    const n = clean.length, out: Point2[] = [];
    const at = (i: number): Point2 => closed ? clean[(i + n) % n] : clean[Math.max(0, Math.min(n - 1, i))];
    const spans = closed ? n : n - 1;
    for (let i = 0; i < spans; i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      for (let s = 0; s < steps; s++) out.push(ShapePath.catmullRom(p0, p1, p2, p3, s / steps));
    }
    if (!closed) out.push([clean[n - 1][0], clean[n - 1][1]]);
    return out;
  }

  /** Twice the signed area: positive when the points go anticlockwise. */
  static area(points: readonly Point2[]): number {
    let sum = 0;
    for (let i = 0, n = points.length; i < n; i++) {
      const a = points[i], b = points[(i + 1) % n];
      sum += a[0] * b[1] - b[0] * a[1];
    }
    return sum;
  }

  /** The points without repeats one after the other (nor a last one on the first, when closed). */
  static distinct(points: readonly Point2[], closed: boolean): Point2[] {
    const out: Point2[] = [];
    for (const p of points) {
      const last = out[out.length - 1];
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 1e-6) out.push([p[0], p[1]]);
    }
    if (closed && out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= 1e-6) out.pop();
    return out;
  }

  private static catmullRom(p0: Point2, p1: Point2, p2: Point2, p3: Point2, t: number): Point2 {
    const t2 = t * t, t3 = t2 * t;
    const f = (a: number, b: number, c: number, d: number) =>
      0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
    return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
  }
}
