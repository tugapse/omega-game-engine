/** The scene's optional index: the same frame with it and without it, whatever happens to the scene. */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { Camera, FrameDataBuilder, Mesh, MeshData, RendererBehaviour, RenderLayer, Scene, SceneEntity, ShadowCasters, SpatialIndexMode } from '../src';

class Plain extends RendererBehaviour {
  override initialize(): boolean { return true; }
}

const cube = (r: number) => new MeshData([[-r, -r, -r], [r, r, r], [r, -r, r]] as any, [] as any, [] as any, [0, 1, 2]);

function random(seed: number): () => number {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}

function add(scene: Scene, name: string, at: number[], size = 1, layer = RenderLayer.OPAQUE): SceneEntity {
  const e = new SceneEntity(name), r = new Plain(null as never);
  r.mesh = new Mesh();
  if (size) r.mesh.meshData = cube(size);
  r.renderLayer = layer;
  e.addBehaviour(r);
  e.transform.setLocalPosition(at[0], at[1], at[2]);
  scene.addEntity(e);
  return e;
}

function look(camera: Camera, eye: number[], target: number[]): void {
  camera.transform.setLocalPosition(eye[0], eye[1], eye[2]);
  camera.transform.lookAt(target as any);
  camera.refreshMatrices();
}

/** What is drawn and what casts shadows, each way. */
function frames(scene: Scene, camera: Camera): Record<string, string[]>[] {
  for (const o of scene.objects) if (!o.transform.parent) o.transform.updateMatrices();
  const mode = scene.spatialIndex.mode, light = [{ matrix: camera.projectionMatrix }];
  const names = (l: SceneEntity[]) => l.map((e) => e.name);
  return [mode, SpatialIndexMode.None].map((m) => {
    // The index is kept between frames: only asked or not.
    const index = scene.spatialIndex, own = index.sync;
    if (m === SpatialIndexMode.None) index.sync = () => {};
    index.mode = m;
    const f = FrameDataBuilder.build(scene, camera, 0);
    const casters = ShadowCasters.reaching(m === SpatialIndexMode.None ? f.shadowCasters : ShadowCasters.among(index.queryLights(light)), light, camera.transform.worldPosition);
    index.sync = own;
    index.mode = mode;
    return { opaque: names(f.opaque), transparent: names(f.transparent), skybox: names(f.skybox), casters: names(casters) };
  });
}

describe.each([SpatialIndexMode.Quadtree, SpatialIndexMode.Octree])('the %s', (mode) => {
  it.each([1, 7])('draws the same as no index, updated every %i frames', (interval) => {
    const scene = new Scene(), rnd = random(11), camera = new Camera();
    camera.initialize();
    scene.spatialIndex.mode = mode;
    scene.spatialIndex.updateInterval = interval;
    const p = () => [rnd() * 400 - 200, rnd() * 120 - 60, rnd() * 400 - 200];
    const layers = [RenderLayer.OPAQUE, RenderLayer.OPAQUE, RenderLayer.TRANSPARENT];
    for (let i = 0; i < 300; i++) add(scene, `e${i}`, p(), 0.2 + rnd() ** 4 * 60, layers[i % 3]);
    add(scene, 'sky', [0, 0, 0], 1, RenderLayer.SKYBOX);
    add(scene, 'loading', [5000, 0, 0], 0);
    let drawn = 0;
    for (let f = 0; f < 60; f++) {
      const objects = scene.objects, any = () => objects[Math.floor(rnd() * 300) % objects.length];
      for (let k = 0; k < 12; k++) any().transform.translate(rnd() * 3 - 1.5, rnd() - 0.5, rnd() * 3 - 1.5);
      const jump = p();
      any().transform.setLocalPosition(jump[0] * 3, jump[1], jump[2] * 3);
      any().transform.setLocalScale(1 + rnd() * 5, 1, 1);
      any().show = rnd() > 0.5;
      any().active = rnd() > 0.2;
      const r = any().getBehaviour(RendererBehaviour)!;
      if (f % 5 === 0) r.mesh.meshData = cube(1 + rnd() * 20);
      if (f % 9 === 0) r.renderLayer = layers[Math.floor(rnd() * 3)];
      if (f % 4 === 0) scene.removeEntity(any());
      if (f % 4 === 1) add(scene, `n${f}`, p());
      if (f % 10 === 3) any().transform.setParent(objects[1].transform);
      look(camera, p(), p());
      const [indexed, plain] = frames(scene, camera);
      expect(indexed).toEqual(plain);
      drawn += plain.opaque.length;
    }
    expect(drawn).toBeGreaterThan(300);
  });

  it('asks only about what is near the view', () => {
    const scene = new Scene(), camera = new Camera();
    camera.initialize();
    scene.spatialIndex.mode = mode;
    for (let i = 0; i < 400; i++) add(scene, `e${i}`, [(i % 20) * 40 - 400, 0, Math.floor(i / 20) * 40 - 400]);
    look(camera, [0, 5, 0], [0, 5, 100]);
    frames(scene, camera);
    const planes = new Float32Array(24).map((_, i) => (i === 3 ? -380 : i % 4 === 3 ? 1e5 : i === 0 ? 1 : 0)); // x > 380
    expect(scene.spatialIndex.query([planes]).length).toBeLessThan(80);
  });
});

describe('a scene', () => {
  it('has no index unless it is asked for, and saves it only then', () => {
    const scene = new Scene();
    expect(scene.spatialIndex.enabled).toBe(false);
    scene.spatialIndex.fromJson({ mode: 'nonsense', updateInterval: -2 });
    expect(scene.spatialIndex.toJson()).toEqual({ mode: 'none', updateInterval: 10 });
    expect('spatialIndex' in scene.toJsonObject()).toBe(false);
    scene.spatialIndex.fromJson({ mode: 'octree', updateInterval: 4 });
    expect(scene.toJsonObject()['spatialIndex']).toEqual({ mode: 'octree', updateInterval: 4 });
  });
});
