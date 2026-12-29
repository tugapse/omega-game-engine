import { describe, expect, it, vi } from 'vitest';
import { mat4, vec3 } from 'gl-matrix';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Color, CubePrimitive, EntityBehaviour, GIZMO_LINE_FLOATS, GIZMO_VERTEX_FLOATS, GizmoHelper, PackedMeshData, ScriptBehaviour } from '../src';

type Point = number[];
const near = (p: Point) => p.map((n) => Math.round(n * 1e4) / 1e4 + 0);

function linesOf(gizmos: GizmoHelper): { from: Point; to: Point; color: Point }[] {
  const { data, count } = gizmos.buffer.lines;
  return Array.from({ length: count }, (_, i) => {
    const row = Array.from(data.subarray(i * GIZMO_LINE_FLOATS, (i + 1) * GIZMO_LINE_FLOATS));
    return { from: near(row.slice(0, 3)), to: near(row.slice(3, 6)), color: near(row.slice(6)) };
  });
}

function cornersOf(gizmos: GizmoHelper): Point[] {
  const { data, count } = gizmos.buffer.vertices;
  return Array.from({ length: count }, (_, i) => near(Array.from(data.subarray(i * GIZMO_VERTEX_FLOATS, i * GIZMO_VERTEX_FLOATS + 3))));
}

describe('GizmoHelper', () => {
  it('draws with the colour and the matrix of the moment', () => {
    const gizmos = new GizmoHelper();
    gizmos.drawLine([0, 0, 0], [1, 0, 0]);
    gizmos.color = new Color(1, 0, 0, 0.5);
    gizmos.matrix = mat4.fromTranslation(mat4.create(), [0, 5, 0]);
    gizmos.drawRay([1, 0, 0], [0, 2, 0]);
    expect(linesOf(gizmos)).toEqual([
      { from: [0, 0, 0], to: [1, 0, 0], color: [1, 1, 1, 1] },
      { from: [1, 5, 0], to: [1, 7, 0], color: [1, 0, 0, 0.5] },
    ]);
  });

  it('starts again without the state of who drew before', () => {
    const gizmos = new GizmoHelper();
    mat4.translate(gizmos.matrix, gizmos.matrix, [9, 9, 9]);
    gizmos.color = new Color(0, 0, 0);
    gizmos.reset();
    gizmos.drawLine([0, 0, 0], [1, 0, 0]);
    expect(linesOf(gizmos)[0]).toEqual({ from: [0, 0, 0], to: [1, 0, 0], color: [1, 1, 1, 1] });
    gizmos.drawLabel([0, 0, 0], 'a');
    gizmos.clear();
    expect([gizmos.buffer.lines.count, gizmos.labels.length]).toEqual([0, 0]);
  });

  it('joins points in twos, or one after the other', () => {
    const points = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];
    const count = (draw: (g: GizmoHelper) => void) => {
      const gizmos = new GizmoHelper();
      draw(gizmos);
      return gizmos.buffer.lines.count;
    };
    expect(count((g) => g.drawLineList(points))).toBe(2);
    expect(count((g) => g.drawLineStrip(points))).toBe(3);
    expect(count((g) => g.drawLineStrip(points, true))).toBe(4);
  });

  it('keeps round shapes at their radius', () => {
    const gizmos = new GizmoHelper();
    gizmos.drawWireSphere([1, 2, 3], 4);
    gizmos.drawWireCircle([1, 2, 3], 4, [1, 2, 0]);
    for (const { from } of linesOf(gizmos)) expect(vec3.distance(from as vec3, [1, 2, 3])).toBeCloseTo(4, 3);
    gizmos.clear();
    gizmos.drawSphere([1, 2, 3], 4);
    for (const p of cornersOf(gizmos)) expect(vec3.distance(p as vec3, [1, 2, 3])).toBeCloseTo(4, 3);
  });

  it('draws boxes of the size asked for', () => {
    const gizmos = new GizmoHelper();
    gizmos.drawWireCube([0, 1, 0], [2, 4, 6]);
    gizmos.drawCube([0, 1, 0], [2, 4, 6]);
    expect(gizmos.buffer.lines.count).toBe(12);
    const corners = cornersOf(gizmos);
    expect(corners).toHaveLength(36);
    for (const p of corners) expect([Math.abs(p[0]), Math.abs(p[1] - 1), Math.abs(p[2])]).toEqual([1, 2, 3]);
  });

  it('measures a capsule with its round ends', () => {
    const gizmos = new GizmoHelper();
    gizmos.drawWireCapsule([0, 0, 0], 0.5, 3);
    const heights = linesOf(gizmos).flatMap((l) => [l.from[1], l.to[1]]);
    expect([Math.min(...heights), Math.max(...heights)]).toEqual([-1.5, 1.5]);
  });

  it('opens a frustum along +z, as cameras look', () => {
    const gizmos = new GizmoHelper();
    gizmos.drawFrustum([0, 0, 0], 90, 10, 1, 2);
    const ends = linesOf(gizmos).flatMap((l) => [l.from, l.to]);
    expect(ends).toContainEqual([20, 10, 10]);
    expect(ends).toContainEqual([-2, -1, 1]);
  });

  it('draws the edges two triangles share once, and places the mesh', () => {
    const gizmos = new GizmoHelper(), cube = new CubePrimitive();
    gizmos.drawWireMesh(cube, [10, 0, 0], undefined, [0.5, 0.5, 0.5]);
    const keys = linesOf(gizmos).map((l) => JSON.stringify([l.from, l.to]));
    expect(gizmos.buffer.lines.count).toBeLessThan(cube.indices.length);
    expect(new Set(keys).size).toBe(keys.length);
    for (const { from } of linesOf(gizmos)) expect(Math.abs(from[0] - 10)).toBeCloseTo(0.5, 4);
    gizmos.drawMesh(cube);
    expect(gizmos.buffer.vertices.count).toBe(cube.indices.length);
    expect(near(Array.from(gizmos.matrix))).toEqual(near(Array.from(mat4.create())));
  });

  it('draws the meshes of props, that keep their vertices packed', () => {
    const layout = { floats: 4, position: 1, normal: -1, uv: -1, extra: -1 };
    const mesh = new PackedMeshData(new Float32Array([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]), new Uint16Array([0, 1, 2]), layout);
    const gizmos = new GizmoHelper();
    gizmos.drawMesh(mesh);
    gizmos.drawWireMesh(mesh);
    expect(cornersOf(gizmos)).toEqual([[0, 0, 0], [1, 0, 0], [0, 1, 0]]);
    expect(gizmos.buffer.lines.count).toBe(3);
  });

  it('leaves out what has no place, and stops at its limit', () => {
    const gizmos = new GizmoHelper();
    gizmos.drawLine([0, NaN, 0], [1, 0, 0]);
    gizmos.drawWireSphere([0, 0, 0], Infinity);
    gizmos.drawLabel([NaN, 0, 0], 'nowhere');
    expect([gizmos.buffer.lines.count, gizmos.labels.length, gizmos.buffer.overflowed]).toEqual([0, 0, false]);
    for (let i = 0; i <= gizmos.buffer.lines.limit; i++) gizmos.buffer.line([0, 0, 0], [1, 0, 0], [1, 1, 1, 1]);
    expect([gizmos.buffer.lines.count, gizmos.buffer.overflowed]).toEqual([gizmos.buffer.lines.limit, true]);
  });
});

describe('gizmos of a behaviour', () => {
  it('are empty until written, and are not saved', () => {
    class Turret extends ScriptBehaviour {
      override onDrawGizmos(gizmos: GizmoHelper): void {
        gizmos.drawLine([0, 0, 0], [1, 0, 0]);
      }
    }
    const turret = new Turret(), gizmos = new GizmoHelper();
    turret.onDrawGizmosSelected(gizmos);
    expect(gizmos.buffer.lines.count).toBe(0);
    turret.onDrawGizmos(gizmos);
    expect(gizmos.buffer.lines.count).toBe(1);
    expect(turret.onDrawGizmosSelected).toBe(EntityBehaviour.prototype.onDrawGizmosSelected);
    expect(JSON.stringify(turret.toJsonObject())).not.toContain('izmo');
  });
});
