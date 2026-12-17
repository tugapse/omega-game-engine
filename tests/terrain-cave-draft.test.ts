/** A cave editor's draft: nodes, kinds, links, and the cave it digs. */
import { describe, expect, it } from 'vitest';
import { CaveDraftSpace, CAVE_MIN_COVER, CAVE_PATH_STEP, CaveDrafts } from '../src/terrain/terrain-cave-draft';

// The ground rises 0.5 m a metre along x; the terrain sits 100 m along x.
const space: CaveDraftSpace = {
  ground: (x) => x * 0.5,
  toLocal: (x, y, z) => [x - 100, y, z],
  toWorld: (x, y, z) => [x + 100, y, z],
};

describe('the cave draft', () => {
  it('starts with a mouth, then tunnels down from the selected node', () => {
    const d = CaveDrafts.empty();
    expect(CaveDrafts.addNode(d, 10, 0)).toBe(0);
    expect(d.nodes[0]).toMatchObject({ kind: 'entrance', depth: 0, r: 3 });
    CaveDrafts.addNode(d, 20, 0);
    // Deep enough for rock over its roof.
    expect(d.nodes[1]).toMatchObject({ kind: 'tunnel', depth: 3 + CAVE_MIN_COVER });
    expect(CaveDrafts.roofOpens(d.nodes[1])).toBe(false);
    d.nodes[1].depth = 2;
    expect(CaveDrafts.roofOpens(d.nodes[1])).toBe(true);
    expect(CaveDrafts.roofOpens(d.nodes[0])).toBe(false);
    d.nodes[1].depth = 5;
    expect(d.edges).toEqual([[0, 1]]);
    expect(d.selected).toBe(1);
    // A branch from the mouth.
    d.selected = 0;
    CaveDrafts.addNode(d, 10, 10);
    expect(d.edges).toEqual([[0, 1], [0, 2]]);
  });

  it('changes kinds: a chamber grows, the tunnel after it is a tunnel again', () => {
    const d = CaveDrafts.empty();
    CaveDrafts.addNode(d, 0, 0); CaveDrafts.addNode(d, 10, 0);
    CaveDrafts.setNodeKind(d, 1, 'chamber');
    expect(d.nodes[1].r).toBe(7);
    CaveDrafts.addNode(d, 20, 0);
    expect(d.nodes[2].r).toBe(3);
    CaveDrafts.setNodeKind(d, 2, 'entrance');
    expect(d.nodes[2].depth).toBe(0);
  });

  it('removes a node with its tunnels', () => {
    const d = CaveDrafts.empty();
    CaveDrafts.addNode(d, 0, 0); CaveDrafts.addNode(d, 10, 0); CaveDrafts.addNode(d, 20, 0);
    CaveDrafts.removeNode(d, 1);
    expect(d.nodes.length).toBe(2);
    expect(d.edges).toEqual([]);
    expect(d.selected).toBe(1);
  });

  it('becomes a cave in the terrain\'s space, at depths below the ground', () => {
    const d = CaveDrafts.empty(0.3, 9);
    CaveDrafts.addNode(d, 110, 0); CaveDrafts.addNode(d, 130, 0);
    const { cave, replaces } = CaveDrafts.toCave(d, space);
    expect(replaces).toEqual([]);
    expect(cave.nodes[0]).toMatchObject({ x: 10, y: 55, z: 0, kind: 'entrance' });
    expect(cave.nodes[1]).toMatchObject({ x: 30, y: 65 - 3 - CAVE_MIN_COVER, kind: 'tunnel' });
    expect(cave.rough).toBe(0.3);
    expect(cave.seed).toBe(9);
    // The tunnel between goes through points along it (20 m: 4 pieces), as a chain.
    const path = cave.nodes.slice(2);
    expect(path.length).toBe(3);
    expect(path.every((n) => n.kind === 'path')).toBe(true);
    expect(cave.edges).toEqual([[0, 2], [2, 3], [3, 4], [4, 1]]);
  });

  it('keeps tunnels under the ground: the points follow it, winding a little', () => {
    const a = { x: 0, z: 0, depth: 6, r: 3 }, b = { x: 40, z: 0, depth: 10, r: 3 };
    const straight = CaveDrafts.pathBetween(a, b, 0, 1);
    expect(straight.length).toBe(Math.ceil(40 / CAVE_PATH_STEP) - 1);
    straight.forEach((p, i) => {
      const t = (i + 1) / (straight.length + 1);
      expect(p.z).toBeCloseTo(0, 6);
      expect(p.depth).toBeCloseTo(6 + 4 * t, 6);
    });
    // Two shallow ends: rock over the roof all the same, and less near a mouth.
    const shallow = CaveDrafts.pathBetween({ ...a, depth: 4 }, { ...b, depth: 4 }, 0, 1); // roofs just under the ground
    expect(shallow.every((p) => p.depth >= 3 + CAVE_MIN_COVER - 1e-9)).toBe(true);
    const fromMouth = CaveDrafts.pathBetween({ ...a, depth: 0 }, { ...b, depth: 6 }, 0, 1);
    expect(fromMouth[0].depth).toBeLessThan(3 + CAVE_MIN_COVER);
    expect(fromMouth[fromMouth.length - 1].depth).toBeGreaterThanOrEqual(3 + CAVE_MIN_COVER - 1e-9);
    const winding = CaveDrafts.pathBetween(a, b, 1, 1);
    expect(winding.some((p) => Math.abs(p.z) > 0.3)).toBe(true);
    expect(winding.every((p) => Math.abs(p.z) <= 3 * 0.8 + 1e-9)).toBe(true);
    expect(CaveDrafts.pathBetween(a, { ...b, x: 5 }, 1, 1)).toEqual([]);
  });

  it('joins the caves it is linked to, replacing them', () => {
    const other = { nodes: [{ x: 50, y: 0, z: 0, r: 4 }, { x: 60, y: 0, z: 0, r: 4 }], edges: [[0, 1]] as [number, number][] };
    const d = CaveDrafts.empty(0);
    CaveDrafts.addNode(d, 110, 0); CaveDrafts.addNode(d, 113, 0);
    expect(CaveDrafts.link(d, other, 1)).toBe(true);
    expect(CaveDrafts.link(d, other, 1)).toBe(false);
    const { cave, replaces } = CaveDrafts.toCave(d, space);
    expect(replaces).toEqual([other]);
    expect(cave.nodes.slice(0, 4).map((n) => n.x)).toEqual([10, 13, 50, 60]);
    // The link from node 1 (x 113) to the other's node 1 (x 160): 47 m, through path points.
    expect(cave.edges.slice(0, 2)).toEqual([[0, 1], [2, 3]]);
    const chain = cave.edges.slice(2);
    expect(chain[0][0]).toBe(1);
    expect(chain[chain.length - 1][1]).toBe(3);
    expect(cave.nodes.length).toBe(4 + chain.length - 1);
  });

  it('edits a cave already dug, and replaces it', () => {
    const dug = { nodes: [{ x: 10, y: 55, z: 0, r: 3 }, { x: 30, y: 50, z: 0, r: 8 }, { x: 40, y: 50, z: 0, r: 3 }], edges: [[0, 1], [1, 2]] as [number, number][], rough: 0.7 };
    const d = CaveDrafts.fromCave(dug, space);
    expect(d.nodes.map((n) => n.kind)).toEqual(['entrance', 'chamber', 'tunnel']);
    expect(d.nodes[1]).toMatchObject({ x: 130, depth: 15 });
    expect(d.rough).toBe(0.7);
    expect(CaveDrafts.link(d, dug, 0)).toBe(false); // not to itself
    const { cave, replaces } = CaveDrafts.toCave(d, space);
    expect(replaces).toEqual([dug]);
    expect(cave.nodes[1].y).toBeCloseTo(50, 5);
    // Dug again and edited again: the points along its tunnels fold back.
    const again = CaveDrafts.fromCave(cave, space);
    expect(again.nodes.length).toBe(3);
    expect(again.edges).toEqual([[0, 1], [1, 2]]);
  });
});
