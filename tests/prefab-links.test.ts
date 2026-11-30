/**
 * Linked prefab instances: overrides are worked out against the prefab, kept
 * when the prefab changes, reverted, and applied back to the prefab.
 */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import {
  Animator,
  computeOverrides,
  DependencyManager,
  instanceOverrides,
  instantiatePrefab,
  isPrefabInstance,
  overrideCount,
  prefabFromEntity,
  prefabFromInstance,
  prefabInstanceRoot,
  PrefabData,
  refreshPrefabInstance,
  refreshPrefabInstances,
  Scene,
  SceneEntity,
  updateInstanceOverrides,
} from '../src';
import { ColliderBehaviour } from '../src/physics/collider-behaviour';

const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
new DependencyManager().registerDependencies();

function cratePrefab(): PrefabData {
  const root = new SceneEntity('Crate');
  const lid = new SceneEntity('Lid');
  lid.transform.setParent(root.transform);
  lid.transform.setLocalPosition(0, 1, 0);
  root.addBehaviour(new ColliderBehaviour({ type: 'box', halfExtents: [1, 1, 1] }));
  return prefabFromEntity(root);
}

/** A newer version of the crate: the lid higher, a bigger collider, a new handle. */
function cratePrefabV2(v1: PrefabData): PrefabData {
  const v2: PrefabData = JSON.parse(JSON.stringify(v1));
  const lid = v2.objects.find((o) => o['name'] === 'Lid')!;
  lid['transform'].position = [0, 2, 0];
  const collider = v2.objects[0]['behaviours'].find((b: any) => b.shape);
  collider.shape = { type: 'box', halfExtents: [2, 2, 2] };
  const handle = new SceneEntity('Handle');
  const handleJson = handle.toJsonObject();
  handleJson['transform'] = { ...handleJson['transform'], parent: v1.objects[0]['transform'].uuid };
  v2.objects.push(handleJson);
  return v2;
}

const byName = (scene: Scene, name: string) => scene.objects.find((o) => o.name === name);

async function placed() {
  const scene = new Scene();
  const v1 = cratePrefab();
  const { root } = await instantiatePrefab(gl, scene, v1, { prefabUri: 'asset://crate' });
  return { scene, v1, root };
}

describe('linked instances', () => {
  it('keeps the id map and the prefab hash on the root', async () => {
    const { root, v1 } = await placed();
    expect(isPrefabInstance(root)).toBe(true);
    expect(root.prefabIds[v1.root]).toBe(root.uuid);
    expect(root.prefabHash).toMatch(/^[0-9a-f]{8}$/);
    const lid = root.transform.children[0].parentEntity!;
    expect(prefabInstanceRoot(lid)).toBe(root);
    // Unlinked copies have no map.
    const copy = await instantiatePrefab(gl, new Scene(), v1);
    expect(isPrefabInstance(copy.root)).toBe(false);
  });

  it('a fresh instance has no overrides except where it is', async () => {
    const { root, v1 } = await placed();
    expect(overrideCount(instanceOverrides(root, v1))).toBe(0);
    root.transform.setLocalPosition(10, 0, 0);
    const o = instanceOverrides(root, v1);
    expect(o.changes.map((c) => c.path.join('.'))).toEqual(['transform.position']);
  });

  it('records changed values, added and removed entities and behaviours', async () => {
    const { scene, root, v1 } = await placed();
    const lid = byName(scene, 'Lid')!;
    lid.name = 'Top';
    (root.getBehaviour(ColliderBehaviour) as ColliderBehaviour).friction = 0.9;
    const sticker = new SceneEntity('Sticker');
    sticker.transform.setParent(lid.transform);
    scene.addEntity(sticker);
    lid.addBehaviour(new Animator());

    const o = updateInstanceOverrides(root, v1);
    const lidId = Object.entries(root.prefabIds).find(([, i]) => i === lid.uuid)![0];
    expect(o.changes).toContainEqual({ target: lidId, path: ['name'], value: 'Top' });
    expect(o.changes.some((c) => c.target === v1.root && c.path[0] === 'behaviours' && c.path[2] === 'friction' && c.value === 0.9)).toBe(true);
    expect(o.added.map((a) => a['name'])).toEqual(['Sticker']);
    expect(o.addedBehaviours.map((a) => a.target)).toEqual([lidId]);
    expect(root.prefabOverrides).toBe(o);

    // Saved with the root and read back.
    const copy = new SceneEntity('x');
    copy.fromJson(root.toJsonObject());
    expect(copy.prefabIds).toEqual(root.prefabIds);
    expect(copy.prefabOverrides).toEqual(o);
  });

  it('rebuilds from a newer prefab keeping ids, place and overrides', async () => {
    const { scene, root, v1 } = await placed();
    const rootId = root.uuid;
    root.transform.setLocalPosition(10, 0, 0);
    const lid = byName(scene, 'Lid')!;
    const lidId = lid.uuid;
    lid.name = 'Top';
    (root.getBehaviour(ColliderBehaviour) as ColliderBehaviour).friction = 0.9;
    const sticker = new SceneEntity('Sticker');
    sticker.transform.setParent(lid.transform);
    scene.addEntity(sticker);
    updateInstanceOverrides(root, v1);

    const v2 = cratePrefabV2(v1);
    const { root: fresh } = await refreshPrefabInstance(gl, scene, root, v2);
    expect(fresh.uuid).toBe(rootId);
    expect(scene.objects).not.toContain(root);
    expect(scene.objects[0]).toBe(fresh);
    expect(fresh.transform.localPosition[0]).toBeCloseTo(10);
    const top = byName(scene, 'Top')!;
    expect(top.uuid).toBe(lidId);
    expect(top.transform.localPosition[1]).toBeCloseTo(2); // the prefab's change
    const collider = fresh.getBehaviour(ColliderBehaviour) as ColliderBehaviour;
    expect(collider.friction).toBeCloseTo(0.9); // the instance's change
    expect(collider.shape).toEqual({ type: 'box', halfExtents: [2, 2, 2] }); // the prefab's change
    expect(byName(scene, 'Sticker')!.transform.parent).toBe(top.transform);
    expect(byName(scene, 'Handle')!.transform.parent).toBe(fresh.transform);
    expect(scene.objects.map((o) => o.name).sort()).toEqual(['Crate', 'Handle', 'Sticker', 'Top']);
    expect(fresh.prefabHash).not.toBe('');
  });

  it('works out the overrides against the previous prefab when asked', async () => {
    const { scene, root, v1 } = await placed();
    byName(scene, 'Lid')!.name = 'Top'; // edited, never saved
    const { root: fresh } = await refreshPrefabInstance(gl, scene, root, cratePrefabV2(v1), { previous: v1 });
    expect(byName(scene, 'Top')).toBeDefined();
    expect(fresh.prefabOverrides?.changes.length).toBe(1);
  });

  it('keeps entities the instance removed removed', async () => {
    const { scene, root, v1 } = await placed();
    scene.removeEntity(byName(scene, 'Lid')!);
    updateInstanceOverrides(root, v1);
    await refreshPrefabInstance(gl, scene, root, cratePrefabV2(v1));
    expect(byName(scene, 'Lid')).toBeUndefined();
    expect(byName(scene, 'Handle')).toBeDefined();
  });

  it('reverts to the prefab, keeping only where the instance is', async () => {
    const { scene, root, v1 } = await placed();
    root.transform.setLocalPosition(5, 0, 5);
    byName(scene, 'Lid')!.name = 'Top';
    const extra = new SceneEntity('Extra');
    extra.transform.setParent(root.transform);
    scene.addEntity(extra);
    const { root: fresh } = await refreshPrefabInstance(gl, scene, root, v1, { previous: v1, keep: 'rootTransform' });
    expect(byName(scene, 'Lid')).toBeDefined();
    expect(byName(scene, 'Extra')).toBeUndefined();
    expect(fresh.transform.localPosition[2]).toBeCloseTo(5);
  });

  it('applies an instance back to the prefab with the prefab ids and root transform', async () => {
    const { scene, root, v1 } = await placed();
    root.transform.setLocalPosition(10, 0, 0);
    const lid = byName(scene, 'Lid')!;
    lid.name = 'Top';
    const knob = new SceneEntity('Knob');
    knob.transform.setParent(lid.transform);
    scene.addEntity(knob);

    const next = prefabFromInstance(root, v1);
    expect(next.root).toBe(v1.root);
    const lidPrefabId = v1.objects.find((o) => o['name'] === 'Lid')!['uuid'];
    expect(next.objects.find((o) => o['uuid'] === lidPrefabId)!['name']).toBe('Top');
    expect(next.objects[0]['transform'].position).toEqual(v1.objects[0]['transform'].position);
    expect(next.objects.map((o) => o['name'])).toEqual(['Crate', 'Top', 'Knob']);
    // The knob is parented to the lid's prefab transform id.
    const lidTransform = v1.objects.find((o) => o['name'] === 'Lid')!['transform'].uuid;
    expect(next.objects[2]['transform'].parent).toBe(lidTransform);
    expect(next.source).toEqual(v1.source);
    expect(JSON.stringify(next)).not.toContain(root.uuid);
  });

  it('opens a prefab with its own ids for editing', async () => {
    const v1 = cratePrefab();
    const { root } = await instantiatePrefab(gl, new Scene(), v1, { keepIds: true });
    expect(root.uuid).toBe(v1.root);
    expect(isPrefabInstance(root)).toBe(false);
  });

  it('refreshes the instances of a scene whose prefab changed', async () => {
    const { scene, root, v1 } = await placed();
    byName(scene, 'Lid')!.name = 'Top';
    updateInstanceOverrides(root, v1);
    const unlinked = await instantiatePrefab(gl, scene, v1); // a plain copy: never touched
    expect(await refreshPrefabInstances(gl, scene, async () => v1)).toEqual([]); // unchanged
    const v2 = cratePrefabV2(v1);
    const loads: string[] = [];
    const rebuilt = await refreshPrefabInstances(gl, scene, async (uri) => (loads.push(uri), v2));
    expect(loads).toEqual(['asset://crate']);
    expect(rebuilt.map((r) => r.uuid)).toEqual([root.uuid]);
    expect(byName(scene, 'Top')).toBeDefined();
    expect(scene.objects.filter((o) => o.name === 'Handle').length).toBe(1);
    expect(scene.objects).toContain(unlinked.root);
    // A missing prefab leaves the instance alone.
    expect(await refreshPrefabInstances(gl, scene, async () => null)).toEqual([]);
  });

  it('does not count bones an Animator poses as changes', () => {
    const prefab = [
      { uuid: 'r', name: 'Robot', transform: { uuid: 'rt', position: [0, 0, 0] }, behaviours: [] },
      { uuid: 'b', name: 'Bone', transform: { uuid: 'bt', parent: 'rt', rotation: [0, 0, 0] }, behaviours: [] },
    ];
    const instance = JSON.parse(JSON.stringify(prefab));
    instance[1].transform.rotation = [30, 0, 0];
    instance[1].name = 'Arm';
    const same = (id: string) => id;
    expect(computeOverrides(prefab, instance, same, 'r').changes.map((c) => c.path.join('.'))).toEqual(['name', 'transform.rotation']);
    const ignored = computeOverrides(prefab, instance, same, 'r', { ignoreTransformOf: new Set(['b']) });
    expect(ignored.changes.map((c) => c.path.join('.'))).toEqual(['name']);
  });
});
