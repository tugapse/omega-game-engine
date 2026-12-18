/** The terrain's quadtree: what a view sees of it, and the plants drawn for it. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { mat4, vec3 } from 'gl-matrix';
import { Box, Boxes, Instancing, INSTANCE_FLOATS, MeshData, PlantCells, PlantField, PlantGroup, QuadTree, Scene, SceneEntity } from '../src';
import { Culling } from '../src/core/render/culling';

/** Planes of a camera at `eye` looking at `target`. */
function view(eye: vec3, target: vec3, far = 500): Float32Array {
  const m = mat4.perspective(mat4.create(), 1, 1.5, 0.1, far), planes = new Float32Array(24);
  mat4.multiply(m, m, mat4.lookAt(mat4.create(), eye, target, [0, 1, 0]));
  Culling.frustumPlanes(m, planes);
  return planes;
}

function random(seed: number): () => number {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

const quad = () => new MeshData([[-1, 0, 0], [1, 0, 0], [0, 2, 0]] as any, [[0, 0, 1], [0, 0, 1], [0, 0, 1]] as any, [[0, 0], [1, 0], [0, 1]] as any, [0, 1, 2] as any);
const group = (key: string, o: Partial<PlantGroup> = {}): PlantGroup => ({ key, levels: [quad(), quad(), quad()], distances: [50, 120], shadows: true, dress: () => {}, ...o });

function plant(g: PlantGroup, x: number, z: number) {
  const data = new Float32Array(INSTANCE_FLOATS);
  Instancing.pack(data, 0, x, 0, z);
  return { group: g, data };
}

function field(plants: ReturnType<typeof plant>[]) {
  const terrain = new SceneEntity('Terrain'), scene = new Scene();
  scene.addEntity(terrain);
  terrain.transform.updateMatrices();
  const f = new PlantField(new Proxy({}, { get: () => () => null }) as any, terrain);
  f.set('0,0', PlantCells.cut(plants));
  f.settle();
  const drawn = (use: 'view' | 'shadows') => f.batches.filter((b) => b.use === use).map((b) => b.instanceTotal);
  return { f, scene, terrain, drawn };
}

describe('QuadTree', () => {
  it('finds exactly what testing every box finds, once each, for one view or several', () => {
    const rnd = random(7);
    const items = Array.from({ length: 800 }, (_, id) => {
      const x = rnd() * 1000 - 500, y = rnd() * 40, z = rnd() * 1000 - 500, r = 1 + rnd() * 15;
      return { id, box: [x - r, y - r, z - r, x + r, y + r, z + r] as Box };
    });
    const tree = new QuadTree(items);
    for (let i = 0; i < 30; i++) {
      const eye: vec3 = [rnd() * 1000 - 500, 10 + rnd() * 50, rnd() * 1000 - 500];
      const views = [view(eye, [rnd() * 1000 - 500, 0, rnd() * 1000 - 500]), view(eye, [0, 0, 0], 100)].slice(0, 1 + (i % 2));
      const found: number[] = [];
      tree.query(views, (t) => found.push(t.id));
      const expected = items.filter((t) => views.some((v) => Boxes.contained(v, t.box))).map((t) => t.id);
      expect(found.sort((a, b) => a - b)).toEqual(expected);
    }
  });

  it('copes with nothing, and with everything in one place', () => {
    const seen = vi.fn(), box: Box = [0, 0, -11, 1, 1, -10], v = view([0, 0, 0], [0, 0, -1]);
    new QuadTree([]).query([v], seen);
    expect(seen).not.toHaveBeenCalled();
    new QuadTree(Array.from({ length: 50 }, () => ({ box }))).query([v], seen);
    expect(seen).toHaveBeenCalledTimes(50);
  });
});

describe('PlantField', () => {
  const g = group('oak');
  const eye: vec3 = [0, 5, 0], ahead = view(eye, [0, 0, -100]), behind = view(eye, [0, 0, 100]);

  it('draws only the plants in view, each at the level of its distance', () => {
    const { f, drawn } = field([plant(g, 0, -20), plant(g, 3, -20), plant(g, 0, -80), plant(g, 0, -200), plant(g, 0, 300)]);
    f.prepareView(ahead, eye);
    expect(drawn('view')).toEqual([2, 1, 1]);
    f.prepareView(behind, eye);
    expect(drawn('view')).toEqual([0, 0, 1]);
    expect(f.batches.filter((b) => b.use === 'view').map((b) => b.isEmpty)).toEqual([true, true, false]);
  });

  it('gives the lights their own plants, coarser, and none without shadows', () => {
    const { f, drawn } = field([plant(g, 0, -20), plant(g, 0, 20)]);
    f.prepareShadows([ahead, behind], eye);
    expect(drawn('shadows')).toEqual([0, 2, 0]);
    expect(drawn('view')).toEqual([0, 0, 0]);
    f.options.castShadows = false;
    f.prepareShadows([ahead, behind], eye);
    expect(drawn('shadows')).toEqual([0, 0, 0]);
  });

  it('a lamp’s view draws only up to its last plant', () => {
    const { f } = field([plant(g, 0, -20), plant(g, 0, -300)]);
    f.options.shadowCoarser = 9;
    f.prepareShadows([ahead], eye);
    const b = f.batches.find((x) => x.use === 'shadows' && x.instanceTotal)!;
    expect([b.instanceTotal, b.instancesWithin(ahead), b.instancesWithin(view(eye, [0, 5, -1], 60)), b.instancesWithin(behind)]).toEqual([2, 2, 1, 0]);
  });

  it('uploads nothing while a view sees the same', () => {
    const { f } = field([plant(g, 0, -20)]);
    f.prepareView(ahead, eye);
    const b = f.batches[0], version = b.deformationVersion;
    f.prepareView(ahead, eye);
    f.prepareView(view([0.5, 5, 0], [0, 0, -100]), [0.5, 5, 0]);
    expect(b.deformationVersion).toBe(version);
  });

  it('thins the plants out towards the draw distance', () => {
    const at = (z: number) => Array.from({ length: 100 }, (_, i) => plant(g, (i % 10) * 2 - 9, z - i * 0.1));
    const { f, drawn } = field([...at(-40), ...at(-168), ...at(-360)]);
    f.options.drawDistance = 200;
    f.prepareView(ahead, eye);
    const n = drawn('view').reduce((a, b) => a + b);
    expect(n).toBeGreaterThan(110);
    expect(n).toBeLessThan(200);
  });

  it('follows a terrain that is moved and scaled', () => {
    const { f, terrain, drawn } = field([plant(g, 0, -20)]);
    terrain.transform.setLocalPosition(0, 0, 100);
    terrain.transform.updateMatrices();
    f.prepareView(ahead, eye);
    expect(drawn('view')).toEqual([0, 0, 0]);
    f.prepareView(behind, eye);
    expect(drawn('view')).toEqual([0, 1, 0]);
  });

  it('draws a plant that is dissolving in both looks, and beyond only as its impostor', () => {
    const far = group('oak', { levels: [quad(), quad()], distances: [], impostor: { start: 100, end: 120 } });
    const { f, drawn } = field([plant(far, 0, -60), plant(far, 0, -110), plant(far, 0, -260)]);
    f.prepareView(ahead, eye);
    expect(drawn('view')).toEqual([2, 2]);
    expect(f.batches.filter((b) => b.use === 'view').map((b) => b.fade)).toEqual([{ start: 100, end: 120, into: false }, { start: 100, end: 120, into: true }]);
    // The shadows take one or the other, and never coarser than the meshes where they are seen.
    f.prepareShadows([ahead], eye);
    expect(drawn('shadows')).toEqual([1, 2]);
  });

  it('drops the batches of looks no plant has any more', () => {
    const { f, scene } = field([plant(g, 0, -20)]);
    const before = scene.objects.length;
    f.set('0,0', PlantCells.cut([plant(group('pine', { levels: [quad()], distances: [] }), 0, -20)]));
    f.settle();
    expect(f.batches.length).toBe(2);
    expect(scene.objects.length).toBe(before - 4);
    f.destroy();
    expect(scene.objects.length).toBe(1);
  });
});
