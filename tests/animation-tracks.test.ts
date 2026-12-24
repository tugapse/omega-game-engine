import { describe, expect, it, vi } from 'vitest';

// The GL enums read WebGL2RenderingContext constants when imported; Node has none.
vi.hoisted(() => {
  (globalThis as any).WebGL2RenderingContext ??= new Proxy({}, { get: () => 0 });
});
import { AnimationClip, AnimationClipFile, AnimationTrack, Animator, KeyEase, TrackBinding, TrackSampler, TrackValue } from '../src/animation';
import { SceneEntity } from '../src/entities/entity';
import { UiRect } from '../src/ui/ui-rect';
import { Color } from '../src/core/color';
import { Resources } from '../src/core/resources/resources';

const track = (path: string[], component: string, property: string, keys: [number, TrackValue, KeyEase?][]): AnimationTrack =>
  ({ path, component, property, keys: keys.map(([time, value, ease = 'linear']) => ({ time, value, ease })) });

const file = (name: string, tracks: AnimationTrack[], loop = false) => AnimationClipFile.toClip({ name, duration: 1, fps: 60, loop, tracks });

/** A door with a left and a right hinge, each with a handle of the same name. */
function door() {
  const root = new SceneEntity('Door'), left = new SceneEntity('Left'), right = new SceneEntity('Right');
  const handles = [left, right].map((hinge) => {
    hinge.transform.setParent(root.transform);
    const handle = new SceneEntity('Handle');
    handle.transform.setParent(hinge.transform);
    return handle;
  });
  const animator = new Animator();
  root.addBehaviour(animator);
  return { root, left, right, handles, animator };
}

describe('TrackSampler', () => {
  it('goes from key to key by each one\'s ease, holding the ends', () => {
    const t = track([], 'Entity', 'x', [[1, 0], [2, 10, 'step'], [3, 20, 'smooth'], [4, 40]]);
    expect([0, 1.5, 2.9, 3.5, 9].map((at) => TrackSampler.sample(t, at))).toEqual([0, 5, 10, 30, 40]);
    expect(TrackSampler.sample(track([], 'Entity', 'x', []), 1)).toBeUndefined();
  });

  it('mixes vectors part by part and changes switches at their key', () => {
    expect(TrackSampler.sample(track([], 'Transform', 'position', [[0, [0, 0, 0]], [1, [2, 4, 6]]]), 0.5)).toEqual([1, 2, 3]);
    const on = track([], 'Entity', 'active', [[0, false], [1, true]]);
    expect([0.99, 1].map((at) => TrackSampler.sample(on, at))).toEqual([false, true]);
  });

  it('writes the same turn with the angles nearest to others', () => {
    // 100 degrees about y, as it is read back from a quaternion.
    expect(TrackSampler.nearestAngles([180, 80, 180], [0, 90, 0])).toEqual([0, 100, 0]);
    expect(TrackSampler.nearestAngles([0, 0, -170], [0, 0, 175])).toEqual([0, 0, 190]);
    expect(TrackSampler.sameRotation([180, 80, 180], [0, 100, 0])).toBe(true);
    expect(TrackSampler.sameRotation([0, 80, 0], [0, 100, 0])).toBe(false);
  });
});

describe('TrackBinding', () => {
  it('finds entities by path, also when names repeat', () => {
    const { root, handles } = door();
    expect(TrackBinding.entityAt(root, ['Right', 'Handle'])).toBe(handles[1]);
    expect(TrackBinding.pathTo(root, handles[1])).toEqual(['Right', 'Handle']);
    expect(TrackBinding.pathTo(handles[0], root)).toBeNull();
    expect(TrackBinding.resolve(root, { path: ['Gone'], component: 'Transform', property: 'position' })).toBeNull();
  });

  it('reads and writes fields, points and colours in place', () => {
    const { root } = door();
    const rect = new UiRect();
    root.addBehaviour(rect);
    const size = rect.size;
    TrackBinding.resolve(root, { path: [], component: 'UiRect', property: 'size' })!.write([3, 4]);
    expect(size).toEqual({ x: 3, y: 4 });
    TrackBinding.resolve(root, { path: [], component: 'UiRect', property: 'opacity' })!.write(0.5);
    expect(rect.opacity).toBe(0.5);
    root['tint'] = new Color(1, 0, 0, 1);
    const tint = TrackBinding.resolve(root, { path: [], component: 'Entity', property: 'tint' })!;
    expect(tint.read()).toEqual([1, 0, 0, 1]);
    tint.write([0, 1, 0, 1]);
    expect(root['tint'].g).toBe(1);
    expect(TrackBinding.resolve(root, { path: [], component: 'UiRect', property: 'nope' })).toBeNull();
  });

  it('leaves out a value of another kind', () => {
    const { root } = door();
    const active = TrackBinding.resolve(root, { path: [], component: 'Entity', property: 'active' })!;
    active.write(3);
    expect(root.active).toBe(true);
  });
});

describe('AnimationClipFile', () => {
  it('writes and reads a clip, with the keys in order and bad ones left out', () => {
    const data = { ...AnimationClipFile.empty('Open'), loop: true, tracks: [track(['Left'], 'Transform', 'rotation', [[1, [0, 90, 0]], [0, [0, 0, 0], 'smooth']])] };
    const read = AnimationClipFile.read(AnimationClipFile.write(data));
    expect(read.tracks[0].keys.map((k) => k.time)).toEqual([0, 1]);
    expect(read.loop).toBe(true);
    const odd = AnimationClipFile.normalize({ duration: -1, tracks: [{ component: 'Entity' }, { component: 'Entity', property: 'x', keys: [{ time: 0, value: null }, { time: 1, value: 2, ease: '?' }] }] });
    expect(odd.duration).toBe(1);
    expect(odd.tracks).toEqual([track([], 'Entity', 'x', [[1, 2]])]);
    expect(() => AnimationClipFile.read('{"format":"omega.prop"}')).toThrow();
    expect(() => AnimationClipFile.read('{"format":"omega.anim","version":99}')).toThrow(/newer/);
  });
});

describe('Animator with tracks', () => {
  it('plays a clip on the entities under it, and turns past half a turn', () => {
    const { left, handles, animator } = door();
    animator.addClip(file('Open', [
      track(['Left'], 'Transform', 'rotation', [[0, [0, 0, 0]], [1, [0, 720, 0]]]),
      track(['Right', 'Handle'], 'Transform', 'position', [[0, [0, 0, 0]], [1, [0, 2, 0]]]),
    ]));
    animator.play('Open');
    animator.advance(0);
    expect(animator.isPlaying()).toBe(true);
    animator.advance(0.75);
    expect(left.transform.localRotation[1]).toBeCloseTo(540);
    expect(handles[1].transform.localPosition[1]).toBeCloseTo(1.5);
    expect(handles[0].transform.localPosition[1]).toBe(0);
    animator.advance(1);
    // The file says it does not loop, although the Animator does by default.
    expect(animator.isPlaying()).toBe(false);
    expect(left.transform.localRotation[1]).toBeCloseTo(720);
  });

  it('leaves the entities alone while the scene is edited, even playing in the editor', () => {
    const { root, animator } = door();
    animator.addClip(file('Up', [track([], 'Transform', 'position', [[0, [0, 5, 0]]])]));
    animator.playInEditor = true;
    root.scene = { isRunning: false } as any;
    animator.play('Up');
    animator.advance(0.1);
    expect(root.transform.localPosition[1]).toBe(0);
    root.scene = { isRunning: true } as any;
    animator.advance(0.1);
    expect(root.transform.localPosition[1]).toBe(5);
  });

  it('fades between clips, angles the short way', () => {
    const { left, animator } = door();
    animator.addClip(file('A', [track(['Left'], 'Transform', 'position', [[0, [0, 0, 0]]]), track(['Left'], 'Transform', 'rotation', [[0, [0, 350, 0]]])]));
    animator.addClip(file('B', [track(['Left'], 'Transform', 'position', [[0, [4, 0, 0]]]), track(['Left'], 'Transform', 'rotation', [[0, [0, 10, 0]]])]));
    animator.play('A');
    animator.crossFade('B', 1);
    animator.advance(0.5);
    expect(left.transform.localPosition[0]).toBeCloseTo(2);
    expect(left.transform.localRotation[1]).toBeCloseTo(0);
  });

  it('loads .anim files by address, with the names it gives them; a missing one does not stop the others', async () => {
    const text = AnimationClipFile.write({ ...AnimationClipFile.empty('file'), loop: true, tracks: [track([], 'Transform', 'position', [[0, [1, 2, 3]]])] });
    Resources.setLoader({ loadText: async (uri) => { if (uri !== 'asset://open') throw new Error('404'); return text; }, loadImage: async () => { throw new Error('no'); } });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const { root, animator } = door();
      animator.clipUris = ['asset://gone', 'asset://open'];
      animator.clipNames = ['', 'Open'];
      animator.initialize();
      await animator.whenLoaded();
      expect(animator.clipList.map((c) => [c.name, c.loop])).toEqual([['Open', true]]);
      expect(Array.from(root.transform.localPosition)).toEqual([1, 2, 3]);
      expect(warn).toHaveBeenCalledOnce();
    } finally {
      warn.mockRestore();
      Resources.setLoader(null);
      Resources.clear();
    }
  });

  it('goes on with the new keys when a file that plays is loaded again', async () => {
    let height = 1;
    Resources.setLoader({
      loadText: async () => AnimationClipFile.write({ ...AnimationClipFile.empty('Up'), tracks: [track([], 'Transform', 'position', [[0, [0, height, 0]]])] }),
      loadImage: async () => { throw new Error('no'); },
    });
    try {
      const { root, animator } = door();
      animator.clipUris = ['asset://up'];
      animator.initialize();
      await animator.whenLoaded();
      height = 9;
      Resources.for().animations.remove('asset://up');
      await animator.reloadClips();
      animator.advance(0.1);
      expect(root.transform.localPosition[1]).toBe(9);
    } finally {
      Resources.setLoader(null);
      Resources.clear();
    }
  });

  it('keeps an AnimationClip without tracks as it was', () => {
    expect(new AnimationClip('Walk', []).tracks).toEqual([]);
  });
});
