/** 2D: sprite shape outlines, fills, edges and colliders (pure, no GPU). */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Point2, ShapeFill, ShapePath, SpriteShapeMesh } from '../src';

const area = (points: Point2[], tris: number[]) => {
  let sum = 0;
  for (let i = 0; i < tris.length; i += 3) sum += ShapePath.area([points[tris[i]], points[tris[i + 1]], points[tris[i + 2]]]) / 2;
  return sum;
};

describe('ShapePath', () => {
  it('keeps straight outlines and drops repeated points', () => {
    expect(ShapePath.outline([[0, 0], [0, 0], [1, 0], [1, 1], [0, 0]], true, false)).toEqual([[0, 0], [1, 0], [1, 1]]);
  });

  it('curves through every point when smooth', () => {
    const points: Point2[] = [[0, 0], [2, 1], [4, 0]];
    const open = ShapePath.outline(points, false, true, 4);
    expect(open.length).toBe(9);
    for (const p of points) expect(open.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9)).toBe(true);
    expect(ShapePath.outline(points, true, true, 4).length).toBe(12);
  });

  it('knows which way round a loop goes', () => {
    expect(ShapePath.area([[0, 0], [1, 0], [0, 1]])).toBeGreaterThan(0);
    expect(ShapePath.area([[0, 0], [0, 1], [1, 0]])).toBeLessThan(0);
  });
});

describe('ShapeFill', () => {
  it('covers a concave polygon exactly, either way round', () => {
    const l: Point2[] = [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]];
    const tris = ShapeFill.triangulate(l);
    expect(tris.length).toBe(12);
    expect(area(l, tris)).toBeCloseTo(3);
    const back = [...l].reverse();
    expect(area(back, ShapeFill.triangulate(back))).toBeCloseTo(3);
  });

  it('fills nothing with fewer than three points', () => {
    expect(ShapeFill.triangulate([[0, 0], [1, 1]])).toEqual([]);
  });
});

describe('SpriteShapeMesh', () => {
  const square: Point2[] = [[0, 0], [2, 0], [2, 2], [0, 2]];

  it('fills a closed shape with the image repeated every fillScale units', () => {
    const mesh = SpriteShapeMesh.build(square, { closed: true, fill: true, fillScale: 2, edgeWidth: 0, edgeLength: 1 });
    expect(mesh.vertices.length).toBe(4);
    expect(mesh.indices.length).toBe(6);
    expect(mesh.uvs[2]).toEqual([1, -1]);
    expect(mesh.normals.every((n) => n[2] === 1)).toBe(true);
    expect(mesh.providedNormals).toBe(true);
  });

  it('puts an edge strip round the outside, facing away so the edge image is used', () => {
    const mesh = SpriteShapeMesh.build(square, { closed: true, fill: false, fillScale: 1, edgeWidth: 0.5, edgeLength: 1 });
    // Five pairs: the loop closes on its first point.
    expect(mesh.vertices.length).toBe(10);
    expect(mesh.indices.length).toBe(24);
    expect(mesh.normals.every((n) => n[2] === -1)).toBe(true);
    // The first pair is at the corner (0, 0): the outer vertex is outside the square.
    const [outer, inner] = mesh.vertices;
    expect(outer[0]).toBeLessThan(0);
    expect(outer[1]).toBeLessThan(0);
    expect(inner[0]).toBeGreaterThan(0);
    // u runs along the outline in edge lengths: 8 units round.
    expect(mesh.uvs[8][0]).toBeCloseTo(8);
  });

  it('puts an open line\'s edge above it', () => {
    const mesh = SpriteShapeMesh.build([[0, 0], [4, 0]], { closed: false, fill: true, fillScale: 1, edgeWidth: 1, edgeLength: 1 });
    expect(mesh.vertices.length).toBe(4);
    expect(mesh.vertices[0][1]).toBeCloseTo(0.5);
    expect(mesh.uvs[0][1]).toBe(0);
  });

  it('makes colliders from the inside, or a strip along an open line', () => {
    const closed = SpriteShapeMesh.collider(square, true, 0);
    expect(closed.vertices.length).toBe(12);
    expect(closed.indices.length).toBe(6);
    const open = SpriteShapeMesh.collider([[0, 0], [4, 0]], false, 0);
    expect(open.indices.length).toBe(6);
    expect(Math.max(...open.vertices.filter((_, i) => i % 3 === 1))).toBeCloseTo(0.05);
  });
});
