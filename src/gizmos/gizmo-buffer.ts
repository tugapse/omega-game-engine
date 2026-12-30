import { vec3, vec4 } from 'gl-matrix';

/** Numbers a line takes: where it starts and ends, and its colour. */
export const GIZMO_LINE_FLOATS = 10;
/** Numbers a corner of a triangle takes: its place and its colour. */
export const GIZMO_VERTEX_FLOATS = 7;

/** Rows of numbers that grow as they are written, and are written again every frame. */
export class GizmoRows {
  data: Float32Array;
  /** Rows written. */
  count = 0;

  /**
   * @param floats Numbers in a row.
   * @param limit Rows it may have.
   */
  constructor(readonly floats: number, readonly limit: number) {
    this.data = new Float32Array(floats * 256);
  }

  /** Makes room for `rows` more. False when there would be too many. */
  reserve(rows: number): boolean {
    const needed = this.count + rows;
    if (needed > this.limit) return false;
    if (needed * this.floats > this.data.length) {
      const larger = new Float32Array(Math.max(this.data.length * 2, needed * this.floats));
      larger.set(this.data);
      this.data = larger;
    }
    return true;
  }
}

/** The lines and triangles of a frame, in world space. */
export class GizmoBuffer {
  readonly lines = new GizmoRows(GIZMO_LINE_FLOATS, 200_000);
  readonly vertices = new GizmoRows(GIZMO_VERTEX_FLOATS, 600_000);
  /** There was more to draw than the limits allow. */
  overflowed = false;

  clear(): void {
    this.lines.count = this.vertices.count = 0;
    this.overflowed = false;
  }

  /** Adds a line. One with a place that is not a number is left out. */
  line(from: vec3, to: vec3, color: vec4): void {
    if (!GizmoBuffer.isPlace(from) || !GizmoBuffer.isPlace(to)) return;
    const rows = this.lines;
    if (!rows.reserve(1)) {
      this.overflowed = true;
      return;
    }
    const at = rows.count++ * rows.floats;
    rows.data.set(from, at);
    rows.data.set(to, at + 3);
    rows.data.set(color, at + 6);
  }

  /** Adds a triangle, as `line` does. */
  triangle(a: vec3, b: vec3, c: vec3, color: vec4): void {
    const corners = [a, b, c];
    if (!corners.every(GizmoBuffer.isPlace)) return;
    const rows = this.vertices;
    if (!rows.reserve(3)) {
      this.overflowed = true;
      return;
    }
    for (const corner of corners) {
      const at = rows.count++ * rows.floats;
      rows.data.set(corner, at);
      rows.data.set(color, at + 3);
    }
  }

  static isPlace(this: void, p: ArrayLike<number>): boolean {
    return Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]);
  }
}
