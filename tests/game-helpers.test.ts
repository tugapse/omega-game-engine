/**
 * Helpers a game's scripts use: Prefabs.spawn (a prefab by its address, read
 * once per scene), Scene.removeTree, and the Smooth easing helpers.
 */
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});

import { DependencyManager, EntityBehaviour, Prefabs, Scene, SceneEntity, Smooth } from '../src';
import { Resources } from '../src/core/resources/resources';

const gl = new Proxy({}, { get: () => () => null }) as unknown as WebGL2RenderingContext;
new DependencyManager().registerDependencies();

function cratePrefab(): string {
  const root = new SceneEntity('Crate');
  const lid = new SceneEntity('Lid');
  lid.transform.setParent(root.transform);
  return JSON.stringify(Prefabs.fromEntity(root));
}

/** A scene that draws with the fake context, and a loader that answers with the crate. */
function setUp() {
  const scene = new Scene();
  (scene as any).gl = gl;
  const loader = Resources.for(gl).getLoader();
  const read = vi.spyOn(loader, 'loadText').mockResolvedValue(cratePrefab());
  return { scene, read };
}

describe('Prefabs.spawn', () => {
  it('places a copy by its address, named, placed and parented, reading the file once per scene', async () => {
    const { scene, read } = setUp();
    const shelf = new SceneEntity('Shelf');
    scene.addEntity(shelf);
    const a = await Prefabs.spawn(scene, 'asset://crate', { name: 'Crate A', position: [1, 2, 3], parent: shelf });
    const b = await Prefabs.spawn(scene, 'asset://crate');
    expect(read).toHaveBeenCalledTimes(1);
    expect(a.name).toBe('Crate A');
    expect(a.prefabUri).toBe('asset://crate');
    expect(a.transform.parent).toBe(shelf.transform);
    expect(Array.from(a.transform.localPosition)).toEqual([1, 2, 3]);
    expect(b.name).toBe('Crate');
    expect(a.uuid).not.toBe(b.uuid);
    expect(scene.objects.filter((e) => e.name === 'Lid')).toHaveLength(2);

    // Another scene (another Play) reads the file again: it may have changed.
    const other = new Scene();
    (other as any).gl = gl;
    await Prefabs.spawn(other, 'asset://crate');
    expect(read).toHaveBeenCalledTimes(2);
    read.mockRestore();
  });

  it('reads ahead with preload, so spawning does not read again', async () => {
    const { scene, read } = setUp();
    await Prefabs.preload(scene, 'asset://crate');
    await Prefabs.spawn(scene, 'asset://crate');
    expect(read).toHaveBeenCalledTimes(1);
    read.mockRestore();
  });

  it('tries a failed read again next time', async () => {
    const { scene, read } = setUp();
    read.mockRejectedValueOnce(new Error('offline'));
    await expect(Prefabs.spawn(scene, 'asset://crate')).rejects.toThrow('offline');
    await expect(Prefabs.spawn(scene, 'asset://crate')).resolves.toBeInstanceOf(SceneEntity);
    read.mockRestore();
  });
});

describe('Scene.removeTree', () => {
  it('takes an entity and everything under it out of the scene, and off its parent', () => {
    const scene = new Scene();
    const holder = new SceneEntity('Holder');
    const root = new SceneEntity('Root');
    const child = new SceneEntity('Child');
    const grandchild = new SceneEntity('Grandchild');
    root.transform.setParent(holder.transform);
    child.transform.setParent(root.transform);
    grandchild.transform.setParent(child.transform);
    for (const e of [holder, root, child, grandchild]) scene.addEntity(e);
    const stopped: string[] = [];
    class Probe extends EntityBehaviour {
      protected override onStop(): void {
        stopped.push(this.parent.name);
      }
    }
    grandchild.addBehaviour(new Probe());
    root.addBehaviour(new Probe());
    scene.isRunning = true;
    scene.update(0.01);
    scene.removeTree(root);
    expect(scene.objects.map((e) => e.name)).toEqual(['Holder']);
    expect(holder.transform.children).toHaveLength(0);
    expect(stopped.sort()).toEqual(['Grandchild', 'Root']);
  });
});

describe('Smooth', () => {
  it('clamps, mixes, moves towards and follows', () => {
    expect(Smooth.clamp(5, 0, 2)).toBe(2);
    expect(Smooth.clamp(-1)).toBe(0);
    expect(Smooth.lerp(10, 20, 0.25)).toBe(12.5);
    expect(Smooth.towards(0, 1, 0.3)).toBeCloseTo(0.3);
    expect(Smooth.towards(1, 0, 5)).toBe(0);
    // The same distance covered in one long step as in many short ones.
    let a = 0, b = 0;
    a += (1 - a) * Smooth.follow(3, 1);
    for (let i = 0; i < 100; i++) b += (1 - b) * Smooth.follow(3, 0.01);
    expect(a).toBeCloseTo(b, 6);
  });
});
