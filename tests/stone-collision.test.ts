/** Big stones from props collide as spheres, near the camera. */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import {
  Camera,
  ColliderBehaviour,
  INSTANCE_FLOATS,
  PhysicsWorld,
  Resources,
  Scene,
  SceneEntity,
  TerrainBehaviour,
  TerrainPebblesBehaviour,
  PebbleTiles,
  PropEntries,
  PropSets,
  PropBinFile,
  Instancing,
} from '../src';
import { boxMesh, propBinBytes } from './prop-bin-fixture';

const stone = () => propBinBytes({ header: {
  category: 'stone', footprint: { height: 0.6, radius: 0.5, trunk: 0, sink: 0.1 }, collision: { kind: 'sphere', radius: 0.3, minSize: 0.6 },
}, meshes: [{ variant: 0, lod: 0, mesh: boxMesh(1, 0.6) }] });

describe('PebbleTiles.spheres', () => {
  it('keeps the stones at least minSize across, as spheres scaled with them', () => {
    const set = PropSets.fromBin(PropBinFile.read(stone()), 's');
    const data = new Float32Array(2 * INSTANCE_FLOATS);
    Instancing.pack(data, 0, 1, 2, 3, 0, 0.4, 0.4);
    Instancing.pack(data, 1, 5, 2, 6, 0, 2, 2);
    expect(PebbleTiles.spheres(set, data, 2)).toEqual([{ x: 5, y: 2 + 0.6, z: 6, r: 0.6 }]);
  });

  it('makes none for props that do not collide as spheres', () => {
    const set = PropSets.fromBin(PropBinFile.read(propBinBytes()), 'n');
    const data = new Float32Array(INSTANCE_FLOATS);
    Instancing.pack(data, 0, 0, 0, 0, 0, 5, 5);
    expect(PebbleTiles.spheres(set, data, 1)).toEqual([]);
  });
});

describe('TerrainPebblesBehaviour colliders', () => {
  afterEach(() => {
    Resources.setLoader(null);
    PhysicsWorld.main = null;
  });

  it('adds static spheres on the tiles drawn whole, and takes them away with the tile', async () => {
    const bytes = stone();
    Resources.setLoader({ loadText: async () => '', loadImage: async () => { throw new Error('none'); }, loadBinary: async () => bytes.slice().buffer });
    const added: ColliderBehaviour[] = [], removed: ColliderBehaviour[] = [];
    PhysicsWorld.main = { _addCollider: (c: ColliderBehaviour) => added.push(c), _removeCollider: (c: ColliderBehaviour) => removed.push(c) } as any;
    const camera = new Camera('Main');
    (Camera as any)._mainCamera = camera;
    camera.transform.position.vector = new Float32Array([8, 2, 8]) as any;
    const scene = new Scene();
    const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
    const t = new TerrainBehaviour(gl);
    t.createShader = () => new Proxy({}, { get: () => () => true }) as any;
    t.grid.add(0, 0);
    const e = new SceneEntity('Terrain');
    e.addBehaviour(t);
    const p = new TerrainPebblesBehaviour(gl);
    p.entries = [PropEntries.create('asset://stone', { layers: [0], size: [6, 8] })];
    p.perFrame = 100;
    e.addBehaviour(p);
    scene.addEntity(e);
    p.refresh();
    await (p as any).library.ready(['asset://stone']);
    p.refresh();
    p.refresh();
    // The ground's own heightfield aside.
    const spheres = [...new Set(added.filter((c) => c.shape.type === 'sphere'))];
    expect(spheres.length).toBeGreaterThan(0);
    for (const c of spheres) expect((c.shape as { radius: number }).radius).toBeGreaterThanOrEqual(0.3 - 1e-6);
    p.rebuild();
    expect(new Set(removed.filter((c) => c.shape.type === 'sphere')).size).toBe(spheres.length);
  });
});
