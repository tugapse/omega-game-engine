/**
 * Prefabs: saving an entity tree, copying it with fresh ids, placing it in a
 * scene, and importing a model as a prefab. No GPU: the GL context and
 * textures are fakes, the model data is built by hand.
 */
import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

vi.mock('../src/textures/texture', async (importOriginal) => {
  const original: any = await importOriginal();
  class Texture extends original.Texture {
    override load = vi.fn(async () => {});
  }
  return { ...original, Texture };
});

import {
  Animator,
  DependencyManager,
  MeshData,
  MeshRendererBehaviour,
  Scene,
  SceneEntity,
  SkinnedMeshRendererBehaviour,
  Prefabs,
} from '../src';
import { ColliderBehaviour } from '../src/physics/collider-behaviour';
import { Resources } from '../src/core/resources/resources';
import type { ModelData } from '../src/core/model/model-data';
import { ModelInstantiator } from '../src/model/model-instantiator';

const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
// Loading entities by class name, as the engine does at start.
new DependencyManager().registerDependencies();

function tree() {
  const root = new SceneEntity('Robot');
  const body = new SceneEntity('Body');
  const arm = new SceneEntity('Arm');
  body.transform.setParent(root.transform);
  arm.transform.setParent(body.transform);
  arm.transform.setLocalPosition(1, 2, 3);
  root.addBehaviour(new Animator());
  const skin = new SkinnedMeshRendererBehaviour(gl);
  skin.meshUri = 'asset://m#mesh/0';
  skin.skinUri = 'asset://m#skin/0';
  skin.boneIds = [body.uuid, arm.uuid];
  body.addBehaviour(skin);
  return { root, body, arm, skin };
}

describe('Prefabs.fromEntity', () => {
  it('saves the subtree, root first, without the root parent or transient children', () => {
    const { root, body } = tree();
    const outside = new SceneEntity('World');
    root.transform.setParent(outside.transform);
    const temp = new SceneEntity('Temp');
    temp.transient = true;
    temp.transform.setParent(body.transform);

    const prefab = Prefabs.fromEntity(root);
    expect(Prefabs.isData(prefab)).toBe(true);
    expect(prefab.name).toBe('Robot');
    expect(prefab.root).toBe(root.uuid);
    expect(prefab.objects.map((o) => o['name'])).toEqual(['Robot', 'Body', 'Arm']);
    expect(prefab.objects[0]['transform'].parent).toBeUndefined();
    expect(prefab.objects[1]['transform'].parent).toBe(root.transform.uuid);
    // Plain JSON: it can be written to a file as is.
    expect(JSON.parse(JSON.stringify(prefab))).toEqual(prefab);
  });

  it('keeps model meshes as references, never vertices', () => {
    const { root, skin } = tree();
    const json = Prefabs.fromEntity(root).objects[1]['behaviours'].find((b: any) => b.meshUri);
    expect(json.meshUri).toBe(skin.meshUri);
    expect(json.mesh).toBeUndefined();
  });
});

describe('Prefabs.remapIds', () => {
  it('gives every entity, transform and behaviour a new id and follows the references', () => {
    const { root, body, arm } = tree();
    const prefab = Prefabs.fromEntity(root);
    let n = 0;
    const { objects, ids } = Prefabs.remapIds(prefab.objects, () => `new-${n++}`);
    const oldIds = [root.uuid, body.uuid, arm.uuid, root.transform.uuid, body.transform.uuid];
    const text = JSON.stringify(objects);
    for (const id of oldIds) {
      expect(ids.has(id)).toBe(true);
      expect(text.includes(id)).toBe(false);
    }
    // The child points at its parent's new transform id; the bones at the new entity ids.
    expect(objects[1]['transform'].parent).toBe(ids.get(root.transform.uuid));
    const skin = objects[1]['behaviours'].find((b: any) => b.boneIds);
    expect(skin.boneIds).toEqual([ids.get(body.uuid), ids.get(arm.uuid)]);
    // Model references are not ids: untouched.
    expect(skin.meshUri).toBe('asset://m#mesh/0');
  });
});

describe('Prefabs.instantiate', () => {
  it('places independent copies with fresh ids, linked to the prefab', async () => {
    const root = new SceneEntity('Crate');
    const lid = new SceneEntity('Lid');
    lid.transform.setParent(root.transform);
    lid.transform.setLocalPosition(0, 1, 0);
    root.addBehaviour(new ColliderBehaviour({ type: 'box', halfExtents: [1, 2, 3] }));
    const prefab = Prefabs.fromEntity(root);

    const scene = new Scene();
    const parent = new SceneEntity('Shelf');
    scene.addEntity(parent);
    const a = await Prefabs.instantiate(gl, scene, prefab, { prefabUri: 'asset://crate', parent: parent.transform });
    const b = await Prefabs.instantiate(gl, scene, prefab, { name: 'Crate 2' });

    expect(a.entities.map((e) => e.name)).toEqual(['Crate', 'Lid']);
    expect(a.root.prefabUri).toBe('asset://crate');
    expect(b.root.prefabUri).toBe('');
    expect(b.root.name).toBe('Crate 2');
    expect(a.root.transform.parent).toBe(parent.transform);
    expect(b.root.transform.parent).toBeNull();
    expect(a.entities[1].transform.parent).toBe(a.root.transform);
    expect(b.entities[1].transform.parent).toBe(b.root.transform);
    expect(a.entities[1].transform.localPosition[1]).toBeCloseTo(1);
    const collider = a.root.getBehaviour(ColliderBehaviour) as ColliderBehaviour;
    expect(collider.shape).toEqual({ type: 'box', halfExtents: [1, 2, 3] });

    const all = [...a.entities, ...b.entities].map((e) => e.uuid);
    expect(new Set(all).size).toBe(4);
    expect(all).not.toContain(root.uuid);
    expect(scene.objects.length).toBe(5);
  });

  it('refuses data that is not a prefab', async () => {
    await expect(Prefabs.instantiate(gl, new Scene(), { type: 'Scene' } as any)).rejects.toThrow('Not a prefab');
  });
});

describe('MeshRendererBehaviour.meshUri', () => {
  it('saves the model reference instead of the vertices', () => {
    const renderer = new MeshRendererBehaviour(gl);
    renderer.mesh.meshData = new MeshData([[0, 0, 0], [1, 0, 0], [0, 1, 0]] as any);
    expect(renderer.serializesMesh).toBe(true);
    expect(renderer.toJsonObject()['mesh']).toBeDefined();

    renderer.meshUri = 'asset://m#mesh/2';
    expect(renderer.serializesMesh).toBe(false);
    const json = renderer.toJsonObject();
    expect(json['meshUri']).toBe('asset://m#mesh/2');
    expect(json['mesh']).toBeUndefined();

    const entity = new SceneEntity('Static');
    entity.addBehaviour(renderer);
    const scene = new Scene();
    scene.addEntity(entity);
    expect(scene.toJsonObject()['meshMaps']).toEqual({});
  });

  it('can be saved while the mesh is still loading', () => {
    const renderer = new MeshRendererBehaviour(gl);
    renderer.meshUri = 'asset://m#mesh/0';
    expect(() => renderer.toJsonObject()).not.toThrow();
    const skinned = new SkinnedMeshRendererBehaviour(gl);
    skinned.meshUri = 'asset://m#mesh/1';
    expect(() => skinned.toJsonObject()).not.toThrow();
  });
});

function fakeModel(): ModelData {
  // Two nodes: a parent moved up 10 and a child mesh node moved right 2.
  const mesh = new MeshData([[-1, -1, -1], [1, 1, 1], [0, 3, 0]] as any);
  return {
    nodes: [
      { name: 'Root', parent: -1, translation: [0, 10, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
      { name: 'Body', parent: 0, translation: [2, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1], mesh: 0, material: 0 },
    ],
    meshes: [mesh],
    skins: [],
    materials: [{ name: 'Paint', color: [1, 0, 0, 1], normal: 0 }],
    images: [{ path: 'textures/paint_n.png' }],
    clips: [{} as any],
    unitScale: 0.01,
  } as unknown as ModelData;
}

describe('ModelInstantiator.fitCollider', () => {
  it('boxes the model in its node hierarchy', () => {
    const box = ModelInstantiator.fitCollider(fakeModel(), 'box')!;
    expect(box.shape).toEqual({ type: 'box', halfExtents: [1, 2, 1] });
    expect(box.offset).toEqual([2, 11, 0]);
  });

  it('makes a convex hull from the vertices', () => {
    const hull = ModelInstantiator.fitCollider(fakeModel(), 'convexHull')!;
    expect(hull.shape.type).toBe('convexHull');
    expect((hull.shape as any).points.length).toBe(9);
  });
});

describe('Prefabs.fromModel', () => {
  it('imports a model as a prefab with a report', async () => {
    const model = fakeModel();
    vi.spyOn(Object.getPrototypeOf(Resources.for(gl)), 'getModel').mockResolvedValue(model);

    const result = await Prefabs.fromModel(gl, 'asset://ship', { name: 'Ship', scale: 2, collider: 'box', sha256: 'abc' });
    expect(result.meshCount).toBe(1);
    expect(result.materialCount).toBe(1);
    expect(result.clipCount).toBe(1);
    expect(result.missingTextures).toEqual(['textures/paint_n.png']);

    const prefab = result.prefab;
    expect(prefab.name).toBe('Ship');
    expect(prefab.source).toEqual({ model: 'asset://ship', sha256: 'abc', settings: { scale: 2, collider: 'box' } });
    expect(prefab.objects.map((o) => o['name'])).toEqual(['Ship', 'Root', 'Body']);
    for (const v of prefab.objects[0]['transform'].scale) expect(v).toBeCloseTo(0.02, 6);
    const behaviours = prefab.objects.flatMap((o) => o['behaviours']);
    const renderer = behaviours.find((b: any) => b.meshUri);
    expect(renderer.meshUri).toBe('asset://ship#mesh/0');
    expect(renderer.mesh).toBeUndefined();
    expect(behaviours.some((b: any) => (b.className ?? b.type) === 'Animator')).toBe(true);
    expect(behaviours.some((b: any) => (b.className ?? b.type) === 'ColliderBehaviour')).toBe(true);
    // Small: no vertices inside.
    expect(JSON.stringify(prefab).length).toBeLessThan(20000);

    // A texture pointed at by hand is used and remembered.
    const fixed = await Prefabs.fromModel(gl, 'asset://ship', { textureMap: { 'textures/paint_n.png': 'asset://img' } });
    expect(fixed.missingTextures).toEqual([]);
    expect(fixed.prefab.source?.settings).toEqual({ textureMap: { 'textures/paint_n.png': 'asset://img' } });
  });
});
