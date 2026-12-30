import { mat4, quat, vec3 } from 'gl-matrix';
import { Color } from '../core/color';
import { MeshData } from '../core/mesh';
import { GizmoBuffer } from './gizmo-buffer';
import { MeshTriangles } from './mesh-triangles';
import { GizmoShapes, LineSink, TriangleSink } from './gizmo-shapes';

/** A text at a place of the world. */
export interface GizmoLabel {
  position: vec3;
  text: string;
  color: Color;
}

/** A place or a size: a `vec3`, or `[x, y, z]`. */
export type GizmoPoint = ArrayLike<number>;

/**
 * What a behaviour draws with in `onDrawGizmos` and `onDrawGizmosSelected`.
 * It only keeps what was asked for; the editor draws it over the scene.
 * Everything is drawn with the `color` and the `matrix` of the moment.
 */
export class GizmoHelper {
  /** The colour of what is drawn next, its alpha included. White at first. */
  color = new Color(1, 1, 1, 1);
  /**
   * Where what is drawn next is placed: the world at first. With
   * `this.transform.modelMatrix`, places are those of the entity's own space.
   */
  matrix: mat4 = mat4.create();

  /** The lines and triangles so far. */
  readonly buffer = new GizmoBuffer();
  /** The texts so far. */
  readonly labels: GizmoLabel[] = [];

  /** Forgets what was drawn, for a new frame. */
  clear(): void {
    this.buffer.clear();
    this.labels.length = 0;
    this.reset();
  }

  /** The colour and the matrix as they are at first. Done before each behaviour draws. */
  reset(): void {
    this.color = new Color(1, 1, 1, 1);
    this.matrix = mat4.create();
  }

  drawLine(from: GizmoPoint, to: GizmoPoint): void {
    this.lines()(GizmoHelper.point(from), GizmoHelper.point(to));
  }

  /** A line from a place, as long as `direction`. */
  drawRay(from: GizmoPoint, direction: GizmoPoint): void {
    this.drawLine(from, [from[0] + direction[0], from[1] + direction[1], from[2] + direction[2]]);
  }

  /** A line for each two points. */
  drawLineList(points: readonly GizmoPoint[]): void {
    for (let i = 0; i + 1 < points.length; i += 2) this.drawLine(points[i], points[i + 1]);
  }

  /**
   * A line through every point.
   * @param closed Whether the last one is joined to the first.
   */
  drawLineStrip(points: readonly GizmoPoint[], closed = false): void {
    for (let i = 0; i + 1 < points.length; i++) this.drawLine(points[i], points[i + 1]);
    if (closed && points.length > 2) this.drawLine(points[points.length - 1], points[0]);
  }

  /**
   * A line with a head at its end.
   * @param headSize The length of the head; a fifth of the line by default.
   */
  drawArrow(from: GizmoPoint, to: GizmoPoint, headSize = vec3.distance(GizmoHelper.point(from), GizmoHelper.point(to)) / 5): void {
    GizmoShapes.arrow(from, to, headSize, this.lines());
  }

  /** @param normal Where the circle faces: up, lying on the ground, by default. */
  drawWireCircle(center: GizmoPoint, radius: number, normal: GizmoPoint = [0, 1, 0]): void {
    GizmoShapes.circle(center, normal, radius, this.lines());
  }

  /** @param size Its width, height and depth. */
  drawWireCube(center: GizmoPoint, size: GizmoPoint): void {
    GizmoShapes.edges(GizmoShapes.boxCorners(center, size), this.lines());
  }

  drawWireSphere(center: GizmoPoint, radius: number): void {
    GizmoShapes.wireSphere(center, radius, this.lines());
  }

  /** @param height Its whole height, along y, round ends included. */
  drawWireCapsule(center: GizmoPoint, radius: number, height: number): void {
    GizmoShapes.wireCapsule(center, radius, height, this.lines());
  }

  /**
   * What a camera sees along +z. For one that is turned, change `matrix`.
   * @param fieldOfView Its height, in degrees.
   */
  drawFrustum(center: GizmoPoint, fieldOfView: number, far: number, near: number, aspect: number): void {
    GizmoShapes.edges(GizmoShapes.frustumCorners(center, fieldOfView, far, near, aspect), this.lines());
  }

  /** The edges of a mesh's triangles. */
  drawWireMesh(mesh: MeshData, position?: GizmoPoint, rotation?: quat, scale?: GizmoPoint): void {
    this.placed(position, rotation, scale, () => new MeshTriangles(mesh).edges(this.lines()));
  }

  /** @param size Its width, height and depth. */
  drawCube(center: GizmoPoint, size: GizmoPoint): void {
    GizmoShapes.faces(GizmoShapes.boxCorners(center, size), this.triangles());
  }

  drawSphere(center: GizmoPoint, radius: number): void {
    GizmoShapes.sphere(center, radius, this.triangles());
  }

  /** A mesh in one colour, without its material. */
  drawMesh(mesh: MeshData, position?: GizmoPoint, rotation?: quat, scale?: GizmoPoint): void {
    this.placed(position, rotation, scale, () => new MeshTriangles(mesh).faces(this.triangles()));
  }

  /** A text centred over a place, always the same size on the screen. */
  drawLabel(position: GizmoPoint, text: string): void {
    const place = vec3.transformMat4(vec3.create(), GizmoHelper.point(position), this.matrix);
    if (GizmoBuffer.isPlace(place)) this.labels.push({ position: place, text: String(text), color: this.color });
  }

  /** Takes lines in the space of `matrix`. */
  private lines(): LineSink {
    const { matrix, buffer } = this, color = this.color.toVec4();
    const a = vec3.create(), b = vec3.create();
    return (from, to) => buffer.line(vec3.transformMat4(a, from, matrix), vec3.transformMat4(b, to, matrix), color);
  }

  /** Takes triangles in the space of `matrix`. */
  private triangles(): TriangleSink {
    const { matrix, buffer } = this, color = this.color.toVec4();
    const p = vec3.create(), q = vec3.create(), r = vec3.create();
    return (a, b, c) =>
      buffer.triangle(vec3.transformMat4(p, a, matrix), vec3.transformMat4(q, b, matrix), vec3.transformMat4(r, c, matrix), color);
  }

  /** Draws with `matrix` moved, and puts it back. */
  private placed(position: GizmoPoint = [0, 0, 0], rotation: quat = [0, 0, 0, 1], scale: GizmoPoint = [1, 1, 1], draw: () => void): void {
    const before = this.matrix;
    const own = mat4.fromRotationTranslationScale(mat4.create(), rotation, GizmoHelper.point(position), GizmoHelper.point(scale));
    this.matrix = mat4.multiply(own, before, own);
    try {
      draw();
    } finally {
      this.matrix = before;
    }
  }

  private static point(p: GizmoPoint): vec3 {
    return [p[0], p[1], p[2]];
  }
}
