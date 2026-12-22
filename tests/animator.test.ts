import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { EntityBehaviour, Scene } from '../src';
import { SceneEntity } from '../src/entities/entity';
import { Animator } from '../src/animation/animator';
import { AnimationClip } from '../src/animation/animation-clip';
import { ResourceManager } from '../src/core/resources/resource-manager';

/** A root with a Hips bone and an Animator holding a 1 s clip that walks Hips 2 units along X and bobs Y. */
function rig(clips: AnimationClip[]) {
  const root = new SceneEntity('Model');
  const hips = new SceneEntity('Hips');
  hips.transform.setParent(root.transform);
  const animator = new Animator();
  root.addBehaviour(animator);
  clips.forEach((c) => animator.addClip(c));
  return { hips, animator };
}
const walk = new AnimationClip('Walk', [{ target: 'Hips', property: 'translation', interpolation: 'LINEAR', times: Float32Array.from([0, 1]), values: Float32Array.from([0, 1, 0, 2, 1.5, 0]) }]);
const idle = new AnimationClip('Idle', [{ target: 'Hips', property: 'translation', interpolation: 'LINEAR', times: Float32Array.from([0, 1]), values: Float32Array.from([5, 1, 0, 5, 1, 0]) }]);

describe('Animator', () => {
  it('keeps clips added in code when it is initialised again (added to a scene)', async () => {
    const { animator } = rig([walk]);
    animator.initialize();
    await animator.whenLoaded();
    expect(animator.clipList.map((c) => c.name)).toEqual(['Walk']);
  });

  it('poses bones by name and advances time', () => {
    const { hips, animator } = rig([walk]);
    animator.play('Walk', { loop: false });
    animator.advance(0.5);
    expect(Array.from(hips.transform.localPosition)).toEqual([1, 1.25, 0]);
  });

  it('keeps the root bone in place horizontally with inPlace', () => {
    const { hips, animator } = rig([walk]);
    animator.inPlace = true;
    animator.play('Walk', { loop: false });
    animator.advance(0.5);
    expect(Array.from(hips.transform.localPosition)).toEqual([0, 1.25, 0]);
  });

  it('loops and fires onLoop, or stops and fires onFinished', () => {
    const { animator } = rig([walk]);
    let loops = 0, finished = 0;
    animator.onLoop.subscribe(() => loops++);
    animator.onFinished.subscribe(() => finished++);
    animator.play('Walk', { loop: true });
    animator.advance(2.5);
    expect(loops).toBe(1); // one wrap per step past the end
    animator.play('Walk', { loop: false });
    animator.advance(3);
    expect(finished).toBe(1);
    expect(animator.isPlaying()).toBe(false);
  });

  it('crossfades between clips', () => {
    const { hips, animator } = rig([walk, idle]);
    animator.play('Walk', { loop: false });
    animator.crossFade('Idle', 1);
    animator.advance(0.5); // walk at 0.5 (x=1), idle x=5, weight 0.5
    expect(hips.transform.localPosition[0]).toBeCloseTo(3);
    animator.advance(0.6);
    expect(hips.transform.localPosition[0]).toBeCloseTo(5);
    expect(animator.currentClip?.name).toBe('Idle');
  });

  it('matches FBX and COLLADA bone names (mixamorig:Hips / mixamorig_Hips)', () => {
    const root = new SceneEntity('Model');
    const hips = new SceneEntity('mixamorig:Hips');
    hips.transform.setParent(root.transform);
    const animator = new Animator();
    root.addBehaviour(animator);
    animator.addClip(new AnimationClip('Dae', [{ target: 'mixamorig_Hips', property: 'translation', interpolation: 'STEP', times: Float32Array.from([0]), values: Float32Array.from([1, 2, 3]) }]));
    animator.play('Dae');
    expect(Array.from(hips.transform.localPosition)).toEqual([1, 2, 3]);
  });

  it('plays clips of other files by the names it gives them, and loads them again', async () => {
    const shared = new AnimationClip('Animation', walk.channels);
    const getModel = vi.spyOn(ResourceManager.prototype, 'getModel').mockImplementation(async () => ({ clips: [shared] }) as any);
    try {
      const { animator } = rig([]);
      animator.clipUris = ['asset://run#anim/0', 'asset://walk#anim/0'];
      animator.clipNames = ['Run'];
      animator.initialize();
      await animator.whenLoaded();
      expect(animator.clipList.map((c) => c.name)).toEqual(['Run', 'Animation']);
      expect(shared.name).toBe('Animation');
      expect(animator.toJsonObject()['clipNames']).toEqual(['Run', '']);

      animator.clipNames = ['Run', 'Walk'];
      await animator.reloadClips();
      expect(animator.clipList.map((c) => c.name)).toEqual(['Run', 'Walk']);

      const copy = new Animator();
      copy.fromJson(animator.toJsonObject());
      expect(copy.clipNames).toEqual(['Run', 'Walk']);
      animator.clipNames = [];
      expect('clipNames' in animator.toJsonObject()).toBe(false);
    } finally {
      getModel.mockRestore();
    }
  });

  it('animates in the editor on its own, without running the other behaviours of its entity', () => {
    const { hips, animator } = rig([walk]);
    const ticks: number[] = [];
    class Script extends EntityBehaviour {
      override update(elapsed: number): void { ticks.push(elapsed); }
    }
    const root = animator.parent;
    root.addBehaviour(new Script());
    const scene = new Scene();
    scene.inEditMode = true;
    (scene.objects as SceneEntity[]).push(root, hips);
    animator.play('Walk');
    animator.playInEditor = true;
    scene.update(0.5);
    expect(hips.transform.localPosition[0]).toBeCloseTo(1);
    expect(ticks).toEqual([]);
    expect(root.updateInEditor).toBe(false);

    animator.playInEditor = false;
    scene.update(0.25);
    expect(hips.transform.localPosition[0]).toBeCloseTo(1);
  });
});
