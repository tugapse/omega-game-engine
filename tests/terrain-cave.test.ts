/** Caves: their shape, the holes they cut, their mesh, and the terrain keeping them. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  SceneEntity,
  TerrainBehaviour,
  TerrainGrid,
  TerrainHistory,
  TerrainMaterial,
  TerrainShader,
  CaveMesher,
  CaveShape,
} from '../src';

describe('a cave', () => {
  it('is air inside its tunnels, blended where they meet', () => {
    const cave = { nodes: [{ x: 0, y: 0, z: 0, r: 2 }, { x: 10, y: 0, z: 0, r: 1 }], edges: [[0, 1]] as [number, number][] };
    // The floor is flat 0.6 of the radius below the axis: nearer than the walls there.
    expect(CaveShape.distance(cave, 0, 0, 0)).toBeCloseTo(-1.2, 5);
    expect(CaveShape.distance(cave, 5, 0, 0)).toBeCloseTo(-0.9, 5);
    expect(CaveShape.distance(cave, 5, 0.5, 0)).toBeCloseTo(0.5 * 1.35 - 1.5, 5); // heights count 1.35 times
    // An arch: wider than tall. 1.4 m to the side is inside, 1.4 m up is out.
    expect(CaveShape.distance(cave, 5, 0, 1.4)).toBeLessThan(0);
    expect(CaveShape.distance(cave, 5, 1.4, 0)).toBeGreaterThan(0);
    expect(CaveShape.distance(cave, 5, -1, 0)).toBeGreaterThan(0); // below the floor
    expect(CaveShape.distance(cave, 5, 3, 0)).toBeGreaterThan(0);
    expect(CaveShape.distance(cave, 0, 0, -3)).toBeCloseTo(1, 1);
    // A lone node is a sphere.
    expect(CaveShape.distance({ nodes: [{ x: 0, y: 0, z: 0, r: 3 }], edges: [] }, 4, 0, 0)).toBeCloseTo(1, 5);
    expect(CaveShape.bounds(cave)).toEqual([-2, -2, -2, 11, 2, 2]);
  });

  it('has rough walls below the ground only, inside a padded box', () => {
    const smooth = { nodes: [{ x: 0, y: -10, z: 0, r: 4 }, { x: 30, y: -10, z: 0, r: 4 }], edges: [[0, 1]] as [number, number][] };
    const rough = { ...smooth, rough: 1, seed: 3 };
    let most = 0;
    for (let x = 0; x <= 30; x += 0.7) {
      for (let a = 0; a < 6.28; a += 0.5) {
        const y = -10 + Math.sin(a) * 4, z = Math.cos(a) * 4;
        const diff = CaveShape.distance(rough, x, y, z, 10) - CaveShape.distance(smooth, x, y, z, 10);
        most = Math.max(most, Math.abs(diff));
        expect(Math.abs(diff)).toBeLessThanOrEqual(3.8 + 1e-6); // walls 0.3 r, mouth 0.65 r
      }
    }
    expect(most).toBeGreaterThan(0.3);
    // Near the ground only the mouth's bumps (which the shader repeats) are left.
    expect(CaveShape.mouthRoughness(rough)).toBeCloseTo(2.6, 6);
    expect(CaveShape.mouthRoughness({ ...smooth, rough: 0.01 })).toBeCloseTo(4 * (0.3 + 0.35 * 0.01), 6);
    let mouthMost = 0;
    for (let x = 0; x <= 30; x += 0.9) {
      const diff = CaveShape.distance(rough, x, -7, 1, 0.3) - CaveShape.distance(smooth, x, -7, 1, 0.3);
      expect(Math.abs(diff)).toBeLessThanOrEqual(2.6 + 1e-6);
      mouthMost = Math.max(mouthMost, Math.abs(diff));
    }
    expect(mouthMost).toBeGreaterThan(0.1);
    expect(CaveShape.mouthRoughness(smooth)).toBe(0);
    expect(CaveShape.bounds(rough)[0]).toBeCloseTo(-7.8, 5);
  });

  it('as a pit, opens above the highest ground and ends depth below it', () => {
    const pit = CaveShape.pit(5, 5, 3, 10, 2, 4);
    expect(CaveShape.distance(pit, 5, 4.5, 5)).toBeLessThan(0); // open at the top of the slope
    expect(CaveShape.distance(pit, 5, 2 - 9.9, 5)).toBeLessThan(0);
    expect(CaveShape.distance(pit, 5, 2 - 10.1, 5)).toBeGreaterThan(0); // the bottom of the bowl
  });
});

describe('the holes of caves', () => {
  it('are the cells whose ground is in the air', () => {
    const g = new TerrainGrid({ resolution: 32, size: 32, heightRange: [-64, 192], splatResolution: 32 });
    g.add(0, 0);
    const mask = CaveMesher.holes(g, 0, 0, [CaveShape.pit(16, 16, 4, 8, 0)])!;
    const open = mask.filter((v) => v === 1).length, edge = mask.filter((v) => v === 2).length;
    // Open where all of the cell is in the air (within about r − 0.7), the edge around it.
    expect(open).toBeGreaterThan(Math.PI * 3 ** 2);
    expect(open).toBeLessThan(Math.PI * 4 ** 2);
    expect(open + edge).toBeGreaterThan(Math.PI * 4 ** 2);
    expect(open + edge).toBeLessThan(Math.PI * 5 ** 2);
    expect(mask[16 * 32 + 16]).toBe(1);
    expect(mask[16 * 32 + 19]).toBe(2);
    expect(mask[16 * 32 + 22]).toBe(0);
    // A cave wholly underground cuts none.
    expect(CaveMesher.holes(g, 0, 0, [{ nodes: [{ x: 16, y: -10, z: 16, r: 3 }], edges: [] }])).toBeNull();
  });
});

describe('the mesh of a cave', () => {
  function pitGround() {
    const g = new TerrainGrid({ resolution: 32, size: 32, heightRange: [-64, 192], splatResolution: 32 });
    const c = g.add(0, 0);
    const pit = CaveShape.pit(16, 16, 4, 8, 0);
    c.setHoles(CaveMesher.holes(g, 0, 0, [pit]));
    return { g, pit };
  }

  it('lines the pit: walls and a floor below the ground, facing the air', () => {
    const { g, pit } = pitGround();
    const m = CaveMesher.create(g, pit, 0.5);
    const count = m.positions.length / 3;
    expect(count).toBeGreaterThan(500);
    expect(m.indices.length % 3).toBe(0);
    let lowest = Infinity, highest = -Infinity;
    for (let i = 0; i < count; i++) {
      const x = m.positions[i * 3], y = m.positions[i * 3 + 1], z = m.positions[i * 3 + 2];
      lowest = Math.min(lowest, y); highest = Math.max(highest, y);
      // Every vertex is on the rock's surface: on the air's edge or the ground.
      const d = CaveShape.distance(pit, x, y, z);
      expect(Math.min(Math.abs(d), Math.abs(y)), `${x} ${y} ${z}`).toBeLessThan(0.35);
      // Normals point into the air: towards the axis on the walls, up on the floor.
      const nx = m.normals[i * 3], ny = m.normals[i * 3 + 1], nz = m.normals[i * 3 + 2];
      if (y < -1 && y > -6) expect(nx * (16 - x) + nz * (16 - z), `${x} ${y} ${z}`).toBeGreaterThan(0);
      if (y < -7.8 && Math.hypot(x - 16, z - 16) < 1) expect(ny).toBeGreaterThan(0.9);
      expect(m.uvs[i * 2]).toBeCloseTo(Math.max(-y, 0), 0);
    }
    expect(lowest).toBeCloseTo(-8, 0);
    expect(highest).toBeLessThan(0.1);
    // Triangles wound to face where their normals point.
    for (let t = 0; t < m.indices.length; t += 3) {
      const [a, b, c] = [m.indices[t], m.indices[t + 1], m.indices[t + 2]];
      const p = (k: number) => [m.positions[k * 3], m.positions[k * 3 + 1], m.positions[k * 3 + 2]];
      const [pa, pb, pc] = [p(a), p(b), p(c)];
      const u = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], w = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
      const cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const n = [0, 1, 2].map((k) => m.normals[a * 3 + k] + m.normals[b * 3 + k] + m.normals[c * 3 + k]);
      expect(cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2]).toBeGreaterThanOrEqual(0);
    }
  });

  it('keeps no ground away from the holes', () => {
    const { g, pit } = pitGround();
    const m = CaveMesher.create(g, pit, 0.5);
    for (let i = 0; i < m.positions.length / 3; i++) {
      expect(Math.hypot(m.positions[i * 3] - 16, m.positions[i * 3 + 2] - 16)).toBeLessThan(4 + 2.5);
    }
  });
});

describe('a terrain with caves', () => {
  function terrain(): TerrainBehaviour {
    const t = new TerrainBehaviour({} as WebGL2RenderingContext);
    t.grid.add(0, 0);
    new SceneEntity('Terrain').addBehaviour(t);
    return t;
  }

  it('cuts the holes of its caves, and fills them when a cave goes', () => {
    const t = terrain();
    const pit = CaveShape.pit(40, 40, 5, 10, 0);
    t.addCave(pit);
    t.refreshCaves();
    expect(t.holeAt(40, 40)).toBe(true);
    expect(t.heightAt(40, 40)).toBeUndefined();
    expect(t.caveAt(41, 40)).toBe(pit);
    expect(t.caveAt(60, 40)).toBeUndefined();
    t.removeCave(pit);
    t.refreshCaves();
    expect(t.holeAt(40, 40)).toBe(false);
    expect(t.grid.get(0, 0)!.holes).toBeNull();
  });

  it('digs a level tunnel into a slope, found from above along its length', () => {
    const t = terrain();
    const c = t.grid.get(0, 0)!, n = t.grid.settings.resolution;
    // Ground rising along x: 0.5 m a metre.
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) c.heights[j * (n + 1) + i] = i * c.spacing * 0.5;
    c.heightVersion++;
    const cave = t.addTunnel(new Float32Array([40, 20, 64]), new Float32Array([70, 20, 64]), 3, 0);
    expect(cave.nodes[0].y).toBe(20);
    expect(cave.nodes[0].x).toBeCloseTo(37, 5); // a radius behind the mouth
    expect(cave.nodes[1].y).toBe(20);
    expect(cave.nodes[1].x).toBeCloseTo(70, 5);
    t.refreshCaves();
    expect(t.holeAt(40, 64)).toBe(true); // the mouth, where the slope meets it
    expect(t.holeAt(60, 64)).toBe(false); // deep inside: the ground is over it
    expect(t.caveAt(60, 64)).toBe(cave);
    expect(t.caveAt(60, 70)).toBeUndefined();
  });

  it('carries a tunnel on from its end, as one cave, undone as a step', () => {
    const t = terrain();
    const cave = t.addTunnel(new Float32Array([20, 0, 20]), new Float32Array([50, -6, 20]), 3);
    expect(cave.rough).toBe(0.5);
    // Over the mouth there is no end to carry on from; over the far end there is.
    expect(t.caveEndAt(18, 20)).toBeUndefined();
    const end = t.caveEndAt(49, 21)!;
    expect(end.node).toBe(1);
    expect(end.point[1]).toBeCloseTo(-6, 5);
    const next = t.extendCave(end.cave, end.node, new Float32Array([50, -9, 60]), 4);
    expect(t.caves).toEqual([next]);
    expect(next.nodes.length).toBe(3);
    expect(next.edges).toEqual([[0, 1], [1, 2]]);
    expect(t.caveAt(50, 40)).toBe(next);
    expect(t.caveEndAt(50, 59)!.node).toBe(2);
    t.undo();
    expect(t.caves.length).toBe(1);
    expect(t.caves[0].nodes.length).toBe(2);
  });

  it('puts an edited or joined cave in place of others, as one step', () => {
    const t = terrain();
    const a = CaveShape.pit(30, 30, 3, 6, 0), b = CaveShape.pit(90, 30, 3, 6, 0), c = CaveShape.pit(30, 90, 3, 6, 0);
    t.addCave(a); t.addCave(b); t.addCave(c);
    const joined = { nodes: [...a.nodes, ...b.nodes.map((n) => ({ ...n, kind: 'chamber' as const }))], edges: [[0, 1], [2, 3], [1, 3]] as [number, number][] };
    t.applyCave(joined, [a, b]);
    expect(t.caves).toEqual([joined, c]);
    expect(t.saveCaves()[0].nodes[2].kind).toBe('chamber');
    t.undo();
    expect(t.caves.length).toBe(3);
    t.applyCave(CaveShape.pit(60, 60, 3, 6, 0));
    expect(t.caves.length).toBe(4);
  });

  it('skips its refresh while nothing changed, and notices a cave changed in place', () => {
    const t = terrain();
    const pit = CaveShape.pit(40, 40, 5, 10, 0);
    t.addCave(pit);
    t.refreshCaves();
    const spy = vi.spyOn(JSON, 'stringify');
    t.refreshCaves();
    t.refreshCaves();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    expect(t.holeAt(40, 40)).toBe(true);
    // Moved in place (not through applyCave): seen all the same.
    for (const n of pit.nodes) n.x += 40;
    t.refreshCaves();
    expect(t.holeAt(40, 40)).toBe(false);
    expect(t.holeAt(80, 40)).toBe(true);
  });

  it('undoes and redoes caves', () => {
    const t = terrain();
    t.addCave(CaveShape.pit(40, 40, 5, 10, 0));
    t.addCave(CaveShape.pit(80, 40, 5, 10, 0));
    t.refreshCaves();
    t.undo();
    t.refreshCaves();
    expect(t.caves.length).toBe(1);
    expect(t.holeAt(80, 40)).toBe(false);
    expect(t.holeAt(40, 40)).toBe(true);
    t.redo();
    t.refreshCaves();
    expect(t.holeAt(80, 40)).toBe(true);
  });

  it('follows the ground: raised over a cave, the holes move with it', () => {
    const t = terrain();
    t.addCave(CaveShape.pit(40, 40, 5, 4, 0));
    t.refreshCaves();
    expect(t.holeAt(40, 40)).toBe(true);
    // The ground lifted well above the pit's top: the pit no longer opens.
    const c = t.grid.get(0, 0)!;
    c.heights.fill(30);
    c.heightVersion++;
    t.refreshCaves();
    expect(t.holeAt(40, 40)).toBe(false);
  });

  it('saves and loads its caves', () => {
    const t = terrain();
    t.addCave(CaveShape.pit(40, 40, 5, 10, 0));
    const json = t.toJsonObject() as any;
    expect(json.caves.length).toBe(1);
    const u = terrain();
    u.loadCaves(json.caves);
    u.refreshCaves();
    expect(u.holeAt(40, 40)).toBe(true);
    expect(u.caves[0]).not.toBe(t.caves[0]);
  });

  it('notices a change to the ground under a box', () => {
    const g = new TerrainGrid({ resolution: 8, size: 8, heightRange: [-64, 192], splatResolution: 8 });
    const c = g.add(0, 0);
    const box: [number, number, number, number, number, number] = [2, -5, 2, 5, 5, 5];
    const before = CaveMesher.groundChecksum(g, box);
    c.heights[4 * 9 + 4] = 1;
    expect(CaveMesher.groundChecksum(g, box)).not.toBe(before);
  });
});

describe('the shapes for the shader', () => {
  it('lists each tunnel as a capsule and each lone node as a sphere, by cave, near a box', () => {
    const caves = [
      { nodes: [{ x: 0, y: 0, z: 0, r: 2 }, { x: 5, y: 0, z: 0, r: 1 }, { x: 0, y: 9, z: 0, r: 3 }], edges: [[0, 1]] as [number, number][] },
      CaveShape.pit(100, 100, 3, 5, 0),
    ];
    const near = CaveShape.pack(caves, [-10, 0, -10, 10, 0, 10]);
    expect(near.count).toBe(2);
    expect(Array.from(near.a.subarray(0, 4))).toEqual([0, 0, 0, 2]);
    expect(Array.from(near.b.subarray(0, 4))).toEqual([5, 0, 0, 1]);
    expect(Array.from(near.a.subarray(4, 8))).toEqual(Array.from(near.b.subarray(4, 8)));
    expect(Array.from(near.group.subarray(0, 2))).toEqual([0, 0]);
    const all = CaveShape.pack(caves, [-10, 0, -10, 200, 0, 200]);
    expect(all.count).toBe(3);
    expect(all.group[2]).toBe(1);
    expect(CaveShape.pack(caves, [-10, 0, -10, 200, 0, 200], 2).count).toBe(2);
  });
});

describe('the cave layers', () => {
  it('are rock for the walls and dirt for the floor', () => {
    const m = new TerrainMaterial();
    const [wall, floor] = TerrainShader.caveLayers(m);
    expect(m.layers[wall].ground).toBe('rock');
    expect(['dirt', 'gravel']).toContain(m.layers[floor].ground);
  });
});

describe('history of values', () => {
  it('undoes a value beside the chunks', () => {
    let v = 1;
    const h = new TerrainHistory();
    const holder = { get: () => v, set: (x: unknown) => { v = x as number; } };
    h.begin('holes');
    h.saveValue(holder);
    v = 2;
    h.saveValue(holder); // only the first copy counts
    v = 3;
    h.end();
    h.undo();
    expect(v).toBe(1);
    h.redo();
    expect(v).toBe(3);
  });
});
