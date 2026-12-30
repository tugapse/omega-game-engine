/** Rocks and stones from props that tell their size, on a terrain. */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, ColliderBehaviour, INSTANCE_FLOATS, Instancing, OutcropRock, OutcropRocks, PhysicsWorld, PropBinFile, PropEntries, PropHull, PropSets, Resources, RockColliders, Scene, SceneEntity, TerrainBehaviour, TerrainGrid, TerrainOutcropsBehaviour } from '../src';
import { boxMesh, propBinBytes } from './prop-bin-fixture';

const rock = (header: object = {}) => PropSets.fromBin(PropBinFile.read(propBinBytes({ header: {
  category: 'rock', footprint: { height: 2, radius: 1.5, trunk: 0, sink: 0.1 }, collision: { kind: 'hull', radius: 0, minSize: 0 }, metres: 2, ...header,
}, meshes: [{ variant: 0, lod: 0, mesh: boxMesh(3, 2) }] })), 'asset://rock');

const ground = (degrees: number) => {
  const grid = new TerrainGrid({ resolution: 32, size: 256, heightRange: [-64, 512], splatResolution: 16 }), c = grid.add(0, 0), rise = Math.tan(degrees * Math.PI / 180);
  for (let j = 0; j <= 32; j++) for (let i = 0; i <= 32; i++) c.heights[j * 33 + i] = i * 8 * rise;
  return { grid, cover: (_x: number, _z: number, out: Float32Array) => { out.fill(1); return out; } };
};
const at = (x: number, z: number, width = 20): OutcropRock => ({ variant: 0, x, y: 0, z, turn: 0, width, height: width });
const placed = (rocks: OutcropRock[], degrees: number, set = rock()) => [...OutcropRocks.entryInstances(rocks, [PropEntries.create('asset://rock', { size: [1, 1] })], [set], ground(degrees), [], 0.4).props.values()].map((d) => Array.from(d)).flat();

describe('rocks with a size of their own', () => {
  it('are that big whatever the outcrop; those without take the outcrop\'s', () => {
    expect(placed([at(100, 100)], 0)[4]).toBe(1);
    expect(placed([at(100, 100)], 0, rock({ metres: undefined }))[4]).toBeCloseTo(20 / 1.5);
  });

  it('sit on the lowest ground under them, never buried', () => {
    const flat = placed([at(100, 100)], 0)[1], slope = placed([at(100, 100)], 40), high = 100 * Math.tan(40 * Math.PI / 180);
    expect(flat).toBeLessThan(0);
    expect(flat).toBeGreaterThan(-0.6);
    expect(slope[1]).toBeLessThan(high - 0.7);
    expect(slope[1]).toBeGreaterThan(high - 2);
  });

  it('do not stand inside each other', () => {
    expect(placed([at(100, 100), at(100.5, 100), at(110, 100)], 0).length / INSTANCE_FLOATS).toBe(2);
  });

  it('stand one over another on a wall, all of the kind painted there', () => {
    expect(placed([at(100, 100), at(101.2, 100)], 0).length / INSTANCE_FLOATS).toBe(1);
    expect(placed([at(100, 100), at(101.2, 100)], 60).length / INSTANCE_FLOATS).toBe(2);
    const entries = [PropEntries.create('asset://a', { weight: 0, mark: 4 }), PropEntries.create('asset://b')], g = ground(0);
    const kinds = (mark: number) => [...OutcropRocks.entryInstances([{ ...at(100, 100), mark }], entries, [rock(), rock()], g, [], 0.4).props.keys()];
    expect([kinds(4), kinds(0)]).toEqual([['0:0'], ['1:0']]);
  });

  it('small stones take their height too', () => {
    expect(PropEntries.ofStone(rock({ category: 'stone', metres: 0.5 }))).toBeCloseTo(0.25);
    expect(PropEntries.ofStone(rock({ category: 'stone', metres: undefined }))).toBeCloseTo(0.25 / 3);
  });
});

describe('the collision of rocks', () => {
  afterEach(() => { PhysicsWorld.main = null; });

  it('is the hull of the mesh, each place once', () => {
    const set = rock(), hull = PropHull.collider(set.header, PropSets.mesh(set, 0, 0)!.packedVertices)!.shape as { type: string; points: number[] };
    expect(hull.type).toBe('convexHull');
    expect(hull.points.length).toBe(8 * 3);
    expect(PropHull.collider(set.header, null)).toBeNull();
  });

  it('is there near the camera only, turned as the rock is', () => {
    const added: ColliderBehaviour[] = [], removed: ColliderBehaviour[] = [];
    PhysicsWorld.main = { _addCollider: (c: ColliderBehaviour) => added.push(c), _removeCollider: (c: ColliderBehaviour) => removed.push(c) } as any;
    const scene = new Scene(), terrain = new SceneEntity('Terrain'), data = new Float32Array(2 * INSTANCE_FLOATS), set = rock();
    scene.addEntity(terrain);
    Instancing.pack(data, 0, 5, 1, 5, Math.PI / 2, 2, 2);
    Instancing.pack(data, 1, 300, 1, 5);
    const colliders = new RockColliders(terrain), groups = () => [{ set, variant: 0, data }];
    colliders.sync(0, 0, 40, groups);
    expect(colliders.count).toBe(1);
    // The shader turns x towards z.
    const m = scene.objects.find((e) => e.name === 'Rock collider')!.transform.modelMatrix;
    expect([m[0], m[2], m[12], m[14]].map((v) => +v.toFixed(3) + 0)).toEqual([0, 2, 5, 5]);
    colliders.sync(2, 0, 40, () => { throw new Error('too soon'); });
    colliders.sync(300, 0, 40, groups);
    expect(colliders.count).toBe(1);
    colliders.clear();
    expect(colliders.count).toBe(0);
  });
});

describe('the rocks of a library', () => {
  afterEach(() => { Resources.setLoader(null); (Camera as any)._mainCamera = null; });

  it('come out on ground made before their props loaded', async () => {
    const bytes = propBinBytes({ header: { category: 'rock', footprint: { height: 2, radius: 1.5, trunk: 0, sink: 0.1 }, metres: 2 }, meshes: [{ variant: 0, lod: 0, mesh: boxMesh(3, 2) }] });
    Resources.setLoader({ loadText: async () => '', loadImage: async () => { throw new Error('none'); }, loadBinary: async () => bytes.slice().buffer });
    (Camera as any)._mainCamera = new Camera('Main');
    const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext, terrain = new TerrainBehaviour(gl), rocks = new TerrainOutcropsBehaviour(gl), entity = new SceneEntity('Terrain'), scene = new Scene();
    terrain.createShader = () => new Proxy({}, { get: () => () => true }) as any;
    terrain.grid.add(0, 0);
    Object.assign(rocks, { entries: [PropEntries.create('asset://rock')], autoFill: true, density: 1, slope: [0, 90], cell: 20, perFrame: 100 });
    entity.addBehaviour(terrain);
    entity.addBehaviour(rocks);
    scene.addEntity(entity);
    rocks.refresh();
    expect(rocks.count).toBe(0);
    await (rocks as any).library.ready(['asset://rock']);
    rocks.refresh();
    expect(rocks.count).toBeGreaterThan(0);
  });
});
