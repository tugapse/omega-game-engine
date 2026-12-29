/** A baked prop drawn at an entity, away from a terrain. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { DependencyManager, PackedMeshData, Prefabs, PropRendererBehaviour, Resources, SceneEntity } from '../src';
import { Culling } from '../src/core/render/culling';
import { boxMesh, FixtureInput, propBinBytes } from './prop-bin-fixture';
import { fakeGl } from './fake-gl';

const URI = 'asset://tree', TREE: FixtureInput = {
  header: { wind: 'tree', doubleSided: true, alphaCutoff: 0.4, lod: [30] },
  meshes: [
    { variant: 0, lod: 0, mesh: boxMesh(1) }, { variant: 0, lod: 1, mesh: boxMesh(2) },
    { variant: 1, lod: 0, mesh: boxMesh(3) }, { variant: 1, lod: 1, mesh: boxMesh(4) },
  ],
};
const planes = new Float32Array(24);

describe('PropRendererBehaviour', () => {
  let gl: WebGL2RenderingContext, bytes: Uint8Array;

  const width = (r: PropRendererBehaviour) => {
    const v = (r.mesh.meshData as PackedMeshData).packedVertices;
    return v[12] - v[0];
  };
  const see = (r: PropRendererBehaviour, distance: number) => r.prepareView(planes, new Float32Array([distance, 0, 0]) as never);
  async function placed(): Promise<PropRendererBehaviour> {
    const entity = new SceneEntity('Tree'), r = new PropRendererBehaviour(gl);
    r.propUri = URI;
    entity.addBehaviour(r);
    r.initialize();
    await r.whenMeshLoaded();
    return r;
  }

  beforeEach(() => {
    new DependencyManager().registerDependencies();
    ({ gl } = fakeGl());
    bytes = propBinBytes(TREE);
    Resources.for(gl).loader = { loadText: async () => '', loadImage: async () => { throw new Error('none'); }, loadBinary: async () => bytes.slice().buffer as ArrayBuffer };
  });
  afterEach(() => Resources.clear());

  it('draws the prop once at its entity, as the prop says', async () => {
    const r = await placed();
    expect(width(r)).toBe(1);
    expect(r.instancesDrawn).toBe(1);
    expect(r.enableCullFace).toBe(false);
    expect(r.alphaThreshold).toBe(0.4);
    expect(r.wind?.[2]).toBe(0.25);
    expect(r.hasShadow).toBe(true);
    r.parent.transform.setLocalScale(9, 9, 9);
    r.parent.transform.updateMatrices();
    const ball = Culling.sphere();
    expect(r.worldBounds(ball)).toBe(true);
    expect(ball.radius).toBeGreaterThan(6);
  });

  it('follows the distance, the variant and the wind asked for', async () => {
    const r = await placed();
    see(r, 100);
    expect([r.lod, width(r)]).toEqual([1, 2]);
    r.propVariant = 1;
    r.windStrength = 0;
    see(r, 100);
    expect([width(r), r.wind]).toEqual([4, null]);
    see(r, 5);
    expect([r.lod, width(r)]).toEqual([0, 3]);
  });

  it('draws the new prop once its file changed, and the old one until then', async () => {
    const r = await placed();
    bytes = propBinBytes({ meshes: [{ variant: 0, lod: 0, mesh: boxMesh(7) }] });
    Resources.reloadProp(URI);
    see(r, 5);
    expect(width(r)).toBe(1);
    await r.whenMeshLoaded();
    expect(width(r)).toBe(7);
    expect(r.wind).toBeNull();
  });

  it('is saved as the file it draws, without its mesh, material or textures', async () => {
    const r = await placed();
    r.propVariant = 1;
    const prefab = Prefabs.fromEntity(r.parent), saved = prefab.objects[0]['behaviours'][0];
    expect(saved).toMatchObject({ propUri: URI, propVariant: 1 });
    expect([saved.mesh, saved.shader, saved.enableCullFace]).toEqual([undefined, undefined, undefined]);
    expect(prefab.textureMaps).toEqual({});
    const again = new PropRendererBehaviour(gl);
    again.fromJson(JSON.parse(JSON.stringify(r.toJsonObject())));
    expect(again.toJsonObject()).toEqual(r.toJsonObject());
  });
});
