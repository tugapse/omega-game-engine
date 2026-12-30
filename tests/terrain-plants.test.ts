/** Painting trees and grass in and out by hand, over what the layers give. */
import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { vec3 } from 'gl-matrix';
import { TerrainMasks } from '../src/terrain/terrain-masks';
import {
  SceneEntity,
  TerrainBehaviour,
  TerrainGrid,
  PLANTS_NEUTRAL,
  PlantChannels,
  BuiltinTrees,
  GrassTiles,
  TerrainBrush,
  TerrainScatter,
} from '../src';

const brush = { radius: 12, strength: 1, hardness: 0.9 };
const layer0 = (_x: number, _z: number, out: Float32Array) => { out.fill(0); out[0] = 1; return out; };
const rock = (_x: number, _z: number, out: Float32Array) => { out.fill(0); out[2] = 1; return out; };

function flat(): TerrainGrid {
  const g = new TerrainGrid();
  g.add(0, 0).heights.fill(5);
  return g;
}

function terrain(): TerrainBehaviour {
  const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
  const t = new TerrainBehaviour(gl);
  t.grid.add(0, 0).heights.fill(5);
  new SceneEntity('Terrain').addBehaviour(t);
  return t;
}

describe('PlantChannels.fit', () => {
  it('leaves the layers alone at 0, takes all away at -1 and fills at 1', () => {
    expect(PlantChannels.fit(0.4, 0)).toBeCloseTo(0.4);
    expect(PlantChannels.fit(0.4, -1)).toBe(0);
    expect(PlantChannels.fit(0.4, 1)).toBe(1);
    expect(PlantChannels.fit(0, 0.5)).toBeCloseTo(0.5);
  });
});

describe('TerrainBrush.paintPlants', () => {
  it('draws, erases and restores one channel, and drops the mask once all is back', () => {
    const g = flat(), c = g.get(0, 0)!;
    expect(c.plants).toBeNull();
    for (let k = 0; k < 20; k++) TerrainBrush.paintPlants(g, 0, 32, 32, brush, 0.1, 'draw');
    expect(c.plants).not.toBeNull();
    expect(g.plantsAt(32, 32, 0)).toBeCloseTo(1, 2);
    expect(g.plantsAt(32, 32, 1)).toBe(0);
    expect(g.plantsAt(60, 60, 0)).toBe(0);
    for (let k = 0; k < 20; k++) TerrainBrush.paintPlants(g, 0, 32, 32, brush, 0.1, 'erase');
    expect(g.plantsAt(32, 32, 0)).toBeCloseTo(-1, 2);
    const v = c.plantsVersion;
    for (let k = 0; k < 40; k++) TerrainBrush.paintPlants(g, 0, 32, 32, { ...brush, radius: 20 }, 0.1, 'restore');
    expect(c.plants).toBeNull();
    expect(c.plantsVersion).toBeGreaterThan(v);
  });
});

describe('scatter and grass with painted plants', () => {
  it('trees grow where they are painted in, even on rock, and not where painted out', () => {
    const g = flat(), c = g.get(0, 0)!;
    const trees = BuiltinTrees.species();
    expect(TerrainScatter.place(g, c, trees, rock, { density: 1 })).toEqual([]);
    for (let k = 0; k < 20; k++) TerrainBrush.paintPlants(g, 0, 32, 32, brush, 0.1, 'draw');
    const painted = TerrainScatter.place(g, c, trees, rock, { density: 1 });
    expect(painted.length).toBeGreaterThan(3);
    for (const t of painted) expect(Math.hypot(t.x - 32, t.z - 32)).toBeLessThan(brush.radius + 1);

    const all = TerrainScatter.place(g, c, trees, layer0, { density: 1, woods: 0 });
    for (let k = 0; k < 20; k++) TerrainBrush.paintPlants(g, 0, 32, 32, brush, 0.1, 'erase');
    const cleared = TerrainScatter.place(g, c, trees, layer0, { density: 1, woods: 0 });
    expect(cleared.length).toBeLessThan(all.length);
    for (const t of cleared) expect(Math.hypot(t.x - 32, t.z - 32)).toBeGreaterThan(brush.radius * 0.8);
  });

  it('grows only what is painted in when fill is off', () => {
    const g = flat(), c = g.get(0, 0)!;
    const trees = BuiltinTrees.species();
    expect(TerrainScatter.place(g, c, trees, layer0, { density: 1, woods: 0 }).length).toBeGreaterThan(10);
    expect(TerrainScatter.place(g, c, trees, layer0, { density: 1, woods: 0, fill: false })).toEqual([]);
    expect(GrassTiles.create(g, 1, 1, 16, layer0, { density: 2, fill: false }).count).toBe(0);
    for (let k = 0; k < 20; k++) TerrainBrush.paintPlants(g, 0, 32, 32, brush, 0.1, 'draw');
    for (let k = 0; k < 20; k++) TerrainBrush.paintPlants(g, 1, 24, 24, brush, 0.1, 'draw');
    const painted = TerrainScatter.place(g, c, trees, layer0, { density: 1, woods: 0, fill: false });
    expect(painted.length).toBeGreaterThan(3);
    for (const t of painted) expect(Math.hypot(t.x - 32, t.z - 32)).toBeLessThan(brush.radius + 1);
    expect(GrassTiles.create(g, 1, 1, 16, layer0, { density: 2, fill: false }).count).toBeGreaterThan(50);
  });

  it('grass follows its own channel', () => {
    const g = flat();
    expect(GrassTiles.create(g, 1, 1, 16, rock, { density: 2 }).count).toBe(0);
    for (let k = 0; k < 20; k++) TerrainBrush.paintPlants(g, 1, 24, 24, brush, 0.1, 'draw');
    expect(GrassTiles.create(g, 1, 1, 16, rock, { density: 2 }).count).toBeGreaterThan(50);
    // The trees' channel does not grow grass.
    const h = flat();
    for (let k = 0; k < 20; k++) TerrainBrush.paintPlants(h, 0, 24, 24, brush, 0.1, 'draw');
    expect(GrassTiles.create(h, 1, 1, 16, rock, { density: 2 }).count).toBe(0);
  });
});

describe('TerrainBehaviour plants and relief', () => {
  it('paints as one undo step and undoes it', () => {
    const t = terrain();
    t.beginStroke('plants');
    for (let k = 0; k < 10; k++) t.paintPlantsAt('grass', vec3.fromValues(20, 5, 20), brush, 0.1, 'draw');
    t.endStroke();
    expect(t.hasPaintedPlants('grass')).toBe(true);
    expect(t.hasPaintedPlants('trees')).toBe(false);
    t.undo();
    expect(t.hasPaintedPlants()).toBe(false);
    t.redo();
    expect(t.hasPaintedPlants('grass')).toBe(true);
  });

  it('clears one channel and keeps the other', () => {
    const t = terrain();
    t.paintPlantsAt('grass', vec3.fromValues(20, 5, 20), brush, 1, 'draw');
    t.paintPlantsAt('trees', vec3.fromValues(40, 5, 40), brush, 1, 'erase');
    t.clearPlants('grass');
    expect(t.hasPaintedPlants('grass')).toBe(false);
    expect(t.hasPaintedPlants('trees')).toBe(true);
    t.clearPlants();
    expect(t.hasPaintedPlants()).toBe(false);
  });

  it('saves the painted plants and the relief with the scene', () => {
    const t = terrain();
    t.paintPlantsAt('trees', vec3.fromValues(20, 5, 20), brush, 1, 'draw');
    t.relief = { seed: 9, amplitude: 80, octaves: 6, sharpness: 2 };
    const json = t.toJsonObject();
    expect((json as any).relief).toEqual(t.relief);
    const saved = t.saveChunks();
    expect(saved[0].plants).toBeDefined();

    const back = terrain();
    back.fromJson(JSON.parse(JSON.stringify(json)));
    expect(back.relief).toEqual({ seed: 9, amplitude: 80, octaves: 6, sharpness: 2 });
    back.loadChunks(saved);
    expect(back.grid.plantsAt(20, 20, 0)).toBeCloseTo(1, 2);
    expect(back.grid.get(0, 0)!.plants![1]).toBe(PLANTS_NEUTRAL);
  });

  it('saves which ones were painted, and clears them with their channel', () => {
    const t = terrain();
    t.paintPlantsAt('trees', vec3.fromValues(20, 5, 20), brush, 1, 'draw', 7);
    t.paintPlantsAt('grass', vec3.fromValues(20, 5, 20), brush, 1, 'draw');
    const back = terrain();
    back.loadChunks(JSON.parse(JSON.stringify(t.saveChunks())));
    expect([0, 1].map((k) => back.grid.plantKindAt(20, 20, k))).toEqual([7, 0]);
    back.clearPlants('trees');
    expect(back.saveChunks()[0].plantKinds).toBeUndefined();
  });

  it('paints stones and rocks on channels of their own, and loads the older two-channel masks', () => {
    const t = terrain();
    t.paintPlantsAt('rocks', vec3.fromValues(20, 5, 20), brush, 1, 'draw');
    expect(t.hasPaintedPlants('rocks')).toBe(true);
    expect(t.hasPaintedPlants('stones')).toBe(false);
    expect(t.grid.plantsAt(20, 20, 3)).toBeCloseTo(1, 2);
    expect(t.grid.plantsAt(20, 20, 0)).toBe(0);
    t.clearPlants('rocks');
    expect(t.hasPaintedPlants()).toBe(false);

    t.paintPlantsAt('trees', vec3.fromValues(20, 5, 20), brush, 1, 'draw');
    const saved = t.saveChunks();
    // As 6.8 saved it: trees and grass only.
    const wide = TerrainMasks.fromText(saved[0].plants!);
    const old = new Uint8Array(wide.length / 2);
    for (let i = 0; i < wide.length / 4; i++) { old[i * 2] = wide[i * 4]; old[i * 2 + 1] = wide[i * 4 + 1]; }
    saved[0].plants = btoa(String.fromCharCode(...old));
    const back = terrain();
    back.loadChunks(saved);
    expect(back.grid.plantsAt(20, 20, 0)).toBeCloseTo(1, 2);
    expect(back.grid.plantsAt(20, 20, 3)).toBe(0);
  });
});
