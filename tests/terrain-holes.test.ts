/** Holes in the ground: the mask, the mesh, the collider, plants, undo and saving. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  SceneEntity,
  TerrainBehaviour,
  TerrainGrid,
  TerrainHistory,
  GrassTiles,
  ChunkMesh,
  TerrainBrush,
  TerrainBytes,
  TerrainScatter,
} from '../src';
import { vec3 } from 'gl-matrix';

const small = { resolution: 8, size: 8, heightRange: [-64, 192] as [number, number], splatResolution: 8 };

describe('the hole mask', () => {
  it('starts empty, is made on the first hole and dropped with the last', () => {
    const g = new TerrainGrid(small);
    const c = g.add(0, 0);
    expect(c.holes).toBeNull();
    const hv = c.heightVersion;
    expect(c.setHole(2, 3, true)).toBe(true);
    expect(c.setHole(2, 3, true)).toBe(false);
    expect(c.isHole(2, 3)).toBe(true);
    expect(c.isHole(3, 2)).toBe(false);
    expect(c.heightVersion).toBe(hv + 1);
    expect(c.holeAtLocal(2.5, 3.5)).toBe(true);
    expect(g.holeAt(2.9, 3.1)).toBe(true);
    expect(g.holeAt(3.1, 3.1)).toBe(false);
    expect(g.heightAt(2.5, 3.5)).toBe(0); // the grid ignores holes
    expect(c.setHole(2, 3, false)).toBe(true);
    expect(c.holes).toBeNull();
    expect(c.setHole(-1, 0, true)).toBe(false);
  });

  it('cuts round holes by cell centre, across chunk borders', () => {
    const g = new TerrainGrid(small);
    g.add(0, 0); g.add(1, 0);
    const changed = TerrainBrush.cutHoles(g, 8, 4, 1.6);
    expect(changed.length).toBe(2);
    expect(g.holeAt(7.5, 4.5)).toBe(true);
    expect(g.holeAt(8.5, 3.5)).toBe(true);
    expect(g.holeAt(10.5, 4.5)).toBe(false);
    TerrainBrush.cutHoles(g, 8, 4, 5, false);
    expect(g.all().every((c) => c.holes === null)).toBe(true);
  });

  it('packs to bits and back', () => {
    const cells = new Uint8Array(20);
    cells[0] = 1; cells[9] = 1; cells[19] = 1;
    const bits = TerrainBytes.packHoles(cells);
    expect(bits.length).toBe(3);
    expect(Array.from(TerrainBytes.unpackHoles(bits, 20))).toEqual(Array.from(cells));
  });
});

describe('the mesh with holes', () => {
  const n = 8;
  const grid = 6 * n * n, skirt = 12 * 4 * n;

  it('leaves the hole cells out at level 0, and the skirt beside them', () => {
    expect(ChunkMesh.indices(n, 0).length).toBe(grid + skirt);
    const holes = new Uint8Array(n * n);
    holes[3 * n + 3] = 1; // inside
    holes[0] = 1; // a corner: on two sides of the skirt
    const idx = ChunkMesh.indices(n, 0, holes);
    expect(idx.length).toBe(grid - 12 + skirt - 24);
  });

  it('far away, leaves a cell out only when all of it is a hole', () => {
    const holes = new Uint8Array(n * n);
    holes[2 * n + 2] = 1; holes[2 * n + 3] = 1; holes[3 * n + 2] = 1;
    expect(ChunkMesh.indices(n, 1, holes).length).toBe(ChunkMesh.indices(n, 1).length);
    holes[3 * n + 3] = 1;
    expect(ChunkMesh.indices(n, 1, holes).length).toBe(ChunkMesh.indices(n, 1).length - 6);
  });

  it('collides with the ground but not the holes', () => {
    const g = new TerrainGrid(small);
    const c = g.add(0, 0, 5);
    c.setHole(1, 1, true);
    const m = ChunkMesh.collision(c);
    expect(m.vertices.length).toBe((n + 1) ** 2 * 3);
    expect(m.indices.length).toBe((n * n - 1) * 6);
    expect(m.vertices[1]).toBe(5);
  });
});

describe('a terrain with holes', () => {
  function terrain(): TerrainBehaviour {
    const t = new TerrainBehaviour({} as WebGL2RenderingContext);
    t.grid.add(0, 0);
    new SceneEntity('Terrain').addBehaviour(t);
    return t;
  }

  it('has no ground over a hole, unless asked where it would be', () => {
    const t = terrain();
    t.holesAt(vec3.fromValues(64, 0, 64), 3);
    expect(t.holeAt(64, 64)).toBe(true);
    expect(t.heightAt(64, 64)).toBeUndefined();
    expect(t.heightAt(64, 64, true)).toBe(0);
    expect(t.heightAt(80, 64)).toBe(0);
    // A ray straight down falls through; aimed over holes it stops at the ground.
    expect(t.raycast(vec3.fromValues(64, 10, 64), vec3.fromValues(0, -1, 0), 50)).toBeUndefined();
    expect(t.raycast(vec3.fromValues(64, 10, 64), vec3.fromValues(0, -1, 0), 50, true)?.[1]).toBeCloseTo(0, 3);
  });

  it('grows nothing in a hole', () => {
    const t = terrain();
    const c = t.grid.get(0, 0)!;
    const cover = (x: number, z: number, out: Float32Array) => t.layerWeightsAt(x, z, out);
    const trees = [{ layers: [0] }];
    const before = TerrainScatter.place(t.grid, c, trees, cover, { density: 1 }).length;
    const grassBefore = GrassTiles.create(t.grid, 3, 3, 16, cover, { layers: [0] }).count;
    t.holesAt(vec3.fromValues(56, 0, 56), 20);
    expect(Array.from(t.layerWeightsAt(56, 56)).every((v) => v === 0)).toBe(true);
    const items = TerrainScatter.place(t.grid, c, trees, cover, { density: 1 });
    expect(items.length).toBeLessThan(before);
    expect(items.every((p) => !t.grid.holeAt(p.x, p.z))).toBe(true);
    expect(grassBefore).toBeGreaterThan(0);
    expect(GrassTiles.create(t.grid, 3, 3, 16, cover, { layers: [0] }).count).toBe(0);
  });

  it('undoes and redoes holes as strokes', () => {
    const t = terrain();
    t.beginStroke('holes');
    t.holesAt(vec3.fromValues(30, 0, 30), 2);
    t.holesAt(vec3.fromValues(34, 0, 30), 2);
    t.endStroke();
    expect(t.holeAt(34, 30)).toBe(true);
    t.holesAt(vec3.fromValues(30, 0, 30), 2, true); // filled: a second step
    expect(t.holeAt(30, 30)).toBe(false);
    t.undo();
    expect(t.holeAt(30, 30)).toBe(true);
    t.undo();
    expect(t.grid.get(0, 0)!.holes).toBeNull();
    t.redo();
    expect(t.holeAt(34, 30)).toBe(true);
    t.clearHoles();
    expect(t.grid.get(0, 0)!.holes).toBeNull();
    t.undo();
    expect(t.holeAt(34, 30)).toBe(true);
  });

  it('keeps holes in the history as a kind of its own', () => {
    const g = new TerrainGrid(small);
    const c = g.add(0, 0);
    const h = new TerrainHistory();
    h.begin('holes');
    h.save(c);
    c.setHole(0, 0, true);
    c.heights[0] = 3; // not a hole stroke's business
    h.end();
    h.undo(g);
    expect(c.holes).toBeNull();
    expect(c.heights[0]).toBe(3);
  });

  it('saves the holes and loads them back', () => {
    const t = terrain();
    t.holesAt(vec3.fromValues(20, 0, 100), 4);
    const saved = t.saveChunks();
    expect(saved[0].holes).toBeDefined();
    const count = t.grid.get(0, 0)!.holes!.reduce((a, b) => a + b, 0);
    const u = terrain();
    u.loadChunks(saved);
    const c = u.grid.get(0, 0)!;
    expect(c.holes!.reduce((a, b) => a + b, 0)).toBe(count);
    expect(u.holeAt(20, 100)).toBe(true);
    // A chunk without holes saves none.
    expect(terrain().saveChunks()[0].holes).toBeUndefined();
  });
});
